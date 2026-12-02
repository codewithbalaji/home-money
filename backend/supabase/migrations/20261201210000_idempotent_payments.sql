-- Idempotent bill / debt payments for the offline queue: an optional client-generated transaction id.
-- A replay (same id, already committed) returns the existing result with no side effects: no second
-- transaction, no second due-date advance, no second outstanding change. Race-safe: the bill/debt row
-- is locked first (replays serialize), and the insert is `on conflict (id) do nothing`.

drop function if exists private.insert_debt_payment(uuid, public.debts, bigint, bigint, bigint, uuid, date, text, uuid, uuid);
drop function if exists public.mark_bill_paid(uuid, bigint, uuid, date, text, bigint, bigint);
drop function if exists public.record_debt_payment(uuid, bigint, bigint, bigint, uuid, date, text);

-- Insert the debt-payment transaction + split. Returns the transaction id, or null when
-- p_tid was already taken (nothing inserted).
create or replace function private.insert_debt_payment(
  hid uuid, d public.debts, p_amount bigint, p_principal bigint, p_interest bigint,
  p_wallet uuid, p_on date, p_note text, p_bill uuid, p_category uuid default null,
  p_tid uuid default null
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  tid uuid;
begin
  insert into public.transactions (id, household_id, kind, amount_minor, occurred_on, wallet_id,
                                   category_id, bill_id, debt_id, note)
  values (coalesce(p_tid, gen_random_uuid()), hid, 'expense', p_amount, p_on, p_wallet,
          coalesce(p_category, private.debt_payment_category(hid, d.kind)), p_bill, d.id, p_note)
  on conflict (id) do nothing
  returning id into tid;
  if tid is null then return null; end if;
  insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
  values (hid, tid, p_principal, p_interest);
  return tid;
end;
$$;

create or replace function public.mark_bill_paid(
  p_bill_id uuid, p_amount_minor bigint default null, p_wallet_id uuid default null,
  p_occurred_on date default null, p_note text default null,
  p_principal_minor bigint default null, p_interest_minor bigint default null,
  p_transaction_id uuid default null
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
  -- Replay of an already-committed payment: report the current state, change nothing.
  if p_transaction_id is not null and exists (
       select 1 from public.transactions t where t.id = p_transaction_id and t.household_id = hid) then
    return query select p_transaction_id, b.next_due_on, b.is_active;
    return;
  end if;
  if not b.is_active then raise exception 'bill_inactive'; end if;
  amt := coalesce(p_amount_minor, b.amount_minor);
  if amt is null or amt <= 0 then raise exception 'invalid_argument: amount'; end if;
  wid := coalesce(p_wallet_id, b.default_wallet_id,
    (select mp.default_wallet_id from public.member_preferences mp
      where mp.member_id = private.current_member_id(hid)));
  if wid is null then raise exception 'invalid_argument: wallet'; end if;
  on_date := coalesce(p_occurred_on, private.today_in(hid));

  if b.debt_id is null then
    insert into public.transactions (id, household_id, kind, amount_minor, occurred_on, wallet_id,
                                     category_id, bill_id, note)
    values (coalesce(p_transaction_id, gen_random_uuid()), hid, 'expense', amt, on_date, wid,
            b.category_id, b.id, p_note)
    on conflict (id) do nothing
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
    tid := private.insert_debt_payment(hid, d, amt, v_pri, v_int, wid, on_date, p_note, b.id,
                                       b.category_id, p_transaction_id);
  end if;
  if tid is null then  -- id taken by a row this household cannot see
    raise exception 'invalid_argument: transaction_id';
  end if;

  nxt := private.next_due_on(b.next_due_on, b.frequency, b.due_day);
  update public.bills set next_due_on = coalesce(nxt, b.next_due_on), is_active = (nxt is not null)
   where id = b.id;
  return query select tid, coalesce(nxt, b.next_due_on), (nxt is not null);
end;
$$;

create or replace function public.record_debt_payment(
  p_debt_id uuid, p_amount_minor bigint, p_principal_minor bigint, p_interest_minor bigint,
  p_wallet_id uuid, p_occurred_on date default null, p_note text default null,
  p_transaction_id uuid default null
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
  d public.debts;
  tid uuid;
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
  -- Replay of an already-committed payment (checked after the debt lock, so it also works once paid off).
  if p_transaction_id is not null and exists (
       select 1 from public.transactions t where t.id = p_transaction_id and t.household_id = hid) then
    return p_transaction_id;
  end if;
  if d.status <> 'active' then raise exception 'debt_closed'; end if;
  tid := private.insert_debt_payment(hid, d, p_amount_minor, p_principal_minor, p_interest_minor,
    p_wallet_id, coalesce(p_occurred_on, private.today_in(hid)), p_note, null, null, p_transaction_id);
  if tid is null then raise exception 'invalid_argument: transaction_id'; end if;
  return tid;
end;
$$;

revoke execute on function
  public.mark_bill_paid(uuid, bigint, uuid, date, text, bigint, bigint, uuid),
  public.record_debt_payment(uuid, bigint, bigint, bigint, uuid, date, text, uuid)
  from public, anon;
grant execute on function
  public.mark_bill_paid(uuid, bigint, uuid, date, text, bigint, bigint, uuid),
  public.record_debt_payment(uuid, bigint, bigint, bigint, uuid, date, text, uuid)
  to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
