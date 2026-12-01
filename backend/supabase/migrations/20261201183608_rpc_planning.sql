-- Phase 2/3 write RPCs (bills, debt payments, balance checks, gold rate, push token is in 3604).
-- All security invoker (RLS applies). Stable error codes (RAISE EXCEPTION 'code[: detail]'):
--   not_authenticated, not_in_household, not_admin, invalid_argument, not_found, bill_inactive,
--   debt_closed, invalid_split, no_gap, already_adjusted,
--   plus trigger codes: principal_exceeds_outstanding, split_sum_mismatch, last_admin.

-- Bill scheduling, SQL twin of backend/src/dates/bills.ts `nextDueOn`: the day-of-month is
-- due_day clamped to the target month's last day (31 -> Feb 28/29). `once` -> null.
create or replace function private.next_due_on(p_cur date, p_freq public.bill_frequency, p_due_day int)
returns date
language sql
immutable
set search_path = ''
as $$
  select case when p_freq = 'once' then null else (
    select (f + (least(p_due_day, extract(day from (f + interval '1 month - 1 day'))::int) - 1))::date
    from (select (date_trunc('month', p_cur::timestamp)
                  + make_interval(months => case p_freq when 'monthly' then 1 when 'bimonthly' then 2
                                                        when 'quarterly' then 3 else 12 end))::date as f) x
  ) end;
$$;

-- Category used for a debt payment of a given kind (falls back to "Other" expense).
create or replace function private.debt_payment_category(hid uuid, p_kind public.debt_kind)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select c.id from public.categories c where c.household_id = hid and c.kind = 'expense'
       and c.name = case p_kind when 'home_loan' then 'Home loan EMI' when 'gold_loan' then 'Gold loan'
                                else 'Other EMI' end),
    (select c.id from public.categories c where c.household_id = hid and c.kind = 'expense'
       and c.name = 'Other'));
$$;

-- Insert the debt-payment transaction + split. Returns the transaction id.
create or replace function private.insert_debt_payment(
  hid uuid, d public.debts, p_amount bigint, p_principal bigint, p_interest bigint,
  p_wallet uuid, p_on date, p_note text, p_bill uuid, p_category uuid default null
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  tid uuid;
begin
  insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id,
                                   category_id, bill_id, debt_id, note)
  values (hid, 'expense', p_amount, p_on, p_wallet,
          coalesce(p_category, private.debt_payment_category(hid, d.kind)), p_bill, d.id, p_note)
  returning id into tid;
  insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
  values (hid, tid, p_principal, p_interest);
  return tid;
end;
$$;

-- ---------------------------------------------------------------------------
-- mark_bill_paid: creates the expense (and the debt split for EMI bills) and advances next_due_on.
-- amount/wallet/date default to the bill's expected amount / default wallet (else my default
-- wallet) / today in household tz. Debt-linked bills: interest = round(outstanding x rate / 12),
-- the rest principal (capped at outstanding; any excess counted as interest), unless
-- p_principal_minor and/or p_interest_minor are given (they must add up to the amount).
-- ---------------------------------------------------------------------------
create or replace function public.mark_bill_paid(
  p_bill_id uuid, p_amount_minor bigint default null, p_wallet_id uuid default null,
  p_occurred_on date default null, p_note text default null,
  p_principal_minor bigint default null, p_interest_minor bigint default null
) returns table (transaction_id uuid, next_due_on date, is_active boolean)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  hid uuid := (select private.my_household_id());
  b public.bills;
  d public.debts;
  amt bigint;
  wid uuid;
  on_date date;
  tid uuid;
  nxt date;
  v_int bigint;
  v_pri bigint;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  select * into b from public.bills where id = p_bill_id and household_id = hid for update;
  if not found then raise exception 'not_found: bill'; end if;
  if not b.is_active then raise exception 'bill_inactive'; end if;
  amt := coalesce(p_amount_minor, b.amount_minor);
  if amt is null or amt <= 0 then raise exception 'invalid_argument: amount'; end if;
  wid := coalesce(p_wallet_id, b.default_wallet_id,
    (select mp.default_wallet_id from public.member_preferences mp
      where mp.member_id = private.current_member_id(hid)));
  if wid is null then raise exception 'invalid_argument: wallet'; end if;
  on_date := coalesce(p_occurred_on, private.today_in(hid));

  if b.debt_id is null then
    insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id,
                                     category_id, bill_id, note)
    values (hid, 'expense', amt, on_date, wid, b.category_id, b.id, p_note)
    returning id into tid;
  else
    select * into d from public.debts where id = b.debt_id and household_id = hid for update;
    if d.status <> 'active' then raise exception 'debt_closed'; end if;
    if p_principal_minor is not null or p_interest_minor is not null then
      v_pri := coalesce(p_principal_minor, amt - p_interest_minor);
      v_int := coalesce(p_interest_minor, amt - p_principal_minor);
    else
      v_int := least(amt, round(d.outstanding_minor::numeric * coalesce(d.interest_rate_bps, 0) / 120000)::bigint);
      v_pri := amt - v_int;
      if v_pri > d.outstanding_minor then  -- overpayment: the excess is not principal
        v_pri := d.outstanding_minor;
        v_int := amt - v_pri;
      end if;
    end if;
    if v_pri < 0 or v_int < 0 or v_pri + v_int <> amt then raise exception 'invalid_split'; end if;
    tid := private.insert_debt_payment(hid, d, amt, v_pri, v_int, wid, on_date, p_note, b.id, b.category_id);
  end if;

  nxt := private.next_due_on(b.next_due_on, b.frequency, b.due_day);
  update public.bills set next_due_on = coalesce(nxt, b.next_due_on), is_active = (nxt is not null)
   where id = b.id;
  return query select tid, coalesce(nxt, b.next_due_on), (nxt is not null);
end;
$$;

-- ---------------------------------------------------------------------------
-- record_debt_payment: one-off payment with an explicit principal/interest split.
-- ---------------------------------------------------------------------------
create or replace function public.record_debt_payment(
  p_debt_id uuid, p_amount_minor bigint, p_principal_minor bigint, p_interest_minor bigint,
  p_wallet_id uuid, p_occurred_on date default null, p_note text default null
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
  d public.debts;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  if p_amount_minor is null or p_amount_minor <= 0 or p_principal_minor is null
     or p_interest_minor is null or p_wallet_id is null then
    raise exception 'invalid_argument';
  end if;
  if p_principal_minor < 0 or p_interest_minor < 0 or p_principal_minor + p_interest_minor <> p_amount_minor then
    raise exception 'invalid_split';
  end if;
  select * into d from public.debts where id = p_debt_id and household_id = hid for update;
  if not found then raise exception 'not_found: debt'; end if;
  if d.status <> 'active' then raise exception 'debt_closed'; end if;
  return private.insert_debt_payment(hid, d, p_amount_minor, p_principal_minor, p_interest_minor,
    p_wallet_id, coalesce(p_occurred_on, private.today_in(hid)), p_note, null);
end;
$$;

-- ---------------------------------------------------------------------------
-- Balance checks. gap_minor = expected - actual: positive = money missing (unlogged spend),
-- negative = more money than the records explain.
-- ---------------------------------------------------------------------------
create or replace function public.record_balance_check(
  p_wallet_id uuid, p_checked_on date, p_actual_minor bigint
) returns table (check_id uuid, expected_minor bigint, actual_minor bigint, gap_minor bigint)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  hid uuid := (select private.my_household_id());
  exp_minor bigint;
  cid uuid;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  if p_actual_minor is null or p_actual_minor < 0 or p_checked_on is null then
    raise exception 'invalid_argument';
  end if;
  select wb.balance_minor into exp_minor from public.wallet_balances(p_checked_on) wb
   where wb.wallet_id = p_wallet_id;
  if not found then raise exception 'not_found: wallet'; end if;
  insert into public.wallet_balance_checks (household_id, wallet_id, checked_on, actual_minor, expected_minor)
  values (hid, p_wallet_id, p_checked_on, p_actual_minor, exp_minor)
  returning id into cid;
  return query select cid, exp_minor, p_actual_minor, exp_minor - p_actual_minor;
end;
$$;

-- Books the gap as an "Unlogged spend" expense dated at the check; marks the check adjusted.
create or replace function public.adjust_balance_check(p_check_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
  c public.wallet_balance_checks;
  gap bigint;
  cat uuid;
  tid uuid;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  select * into c from public.wallet_balance_checks where id = p_check_id and household_id = hid for update;
  if not found then raise exception 'not_found: balance check'; end if;
  if c.resolution = 'adjusted' then raise exception 'already_adjusted'; end if;
  gap := c.expected_minor - c.actual_minor;
  if gap <= 0 then raise exception 'no_gap'; end if;
  select id into cat from public.categories
   where household_id = hid and kind = 'expense' and name = 'Unlogged spend';
  if cat is null then
    insert into public.categories (household_id, kind, name, group_key, icon, sort_order, is_system)
    values (hid, 'expense', 'Unlogged spend', 'other', 'circle-help', 28, true) returning id into cat;
  end if;
  insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id,
                                   category_id, note)
  values (hid, 'expense', gap, c.checked_on, c.wallet_id, cat, 'Balance check adjustment')
  returning id into tid;
  update public.wallet_balance_checks set resolution = 'adjusted', adjustment_transaction_id = tid
   where id = c.id;
  return tid;
end;
$$;

-- ---------------------------------------------------------------------------
-- update_gold_rate (admin): stores the rates, recomputes every non-sold gold asset
-- (grams x rate for its purity) and records today's asset_valuations. Null keeps a rate.
-- Returns the number of assets revalued.
-- ---------------------------------------------------------------------------
create or replace function public.update_gold_rate(p_rate_22k bigint default null, p_rate_24k bigint default null)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
  today date;
  n int;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  if not private.is_household_admin(hid) then raise exception 'not_admin'; end if;
  if (p_rate_22k is null and p_rate_24k is null) or coalesce(p_rate_22k, 0) < 0 or coalesce(p_rate_24k, 0) < 0 then
    raise exception 'invalid_argument';
  end if;
  today := private.today_in(hid);
  update public.household_settings
     set gold_rate_22k_minor_per_g = coalesce(p_rate_22k, gold_rate_22k_minor_per_g),
         gold_rate_24k_minor_per_g = coalesce(p_rate_24k, gold_rate_24k_minor_per_g),
         gold_rate_updated_on = today
   where household_id = hid;
  update public.assets a
     set value_minor = coalesce(private.gold_value_minor(a.household_id, a.gold_grams, a.gold_purity), a.value_minor),
         valued_on = today
   where a.household_id = hid and a.kind = 'gold' and a.status <> 'sold';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function
  public.mark_bill_paid(uuid, bigint, uuid, date, text, bigint, bigint),
  public.record_debt_payment(uuid, bigint, bigint, bigint, uuid, date, text),
  public.record_balance_check(uuid, date, bigint),
  public.adjust_balance_check(uuid),
  public.update_gold_rate(bigint, bigint)
  from public, anon;
grant execute on function
  public.mark_bill_paid(uuid, bigint, uuid, date, text, bigint, bigint),
  public.record_debt_payment(uuid, bigint, bigint, bigint, uuid, date, text),
  public.record_balance_check(uuid, date, bigint),
  public.adjust_balance_check(uuid),
  public.update_gold_rate(bigint, bigint)
  to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
