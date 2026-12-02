-- Phase 2/3 read RPCs. security invoker, stable, language sql. Same conventions as 20261201183550:
-- F = (p_from, p_to, p_wallet_ids, p_member_ids), bounds inclusive; transfers and soft-deleted
-- rows never count; leading predicate t.household_id = (select private.my_household_id()).
-- Month buckets are calendar months (only cashflow_series honors cycle_start_day).

-- ---------------------------------------------------------------------------
-- upcoming_bills(p_days): active bills due on or before today+N (overdue ones included, negative
-- days_left) plus active debts whose due_on / auction_on falls in [today, today+N].
-- item_kind: 'bill' | 'debt_due' | 'auction'. "Today" is in the household timezone.
-- ---------------------------------------------------------------------------
create or replace function public.upcoming_bills(p_days int default 7)
returns table (
  item_kind text, item_id uuid, name text, due_on date, days_left integer, amount_minor bigint,
  is_amount_variable boolean, remind_days_before integer, category_id uuid, wallet_id uuid,
  debt_id uuid
)
language sql stable set search_path = ''
as $$
  with h as (
    select hh.id, (now() at time zone hh.timezone)::date as today
    from public.households hh where hh.id = (select private.my_household_id())
  )
  select * from (
    select 'bill'::text, b.id, b.name, b.next_due_on, (b.next_due_on - h.today)::int, b.amount_minor,
           b.is_amount_variable, b.remind_days_before::int, b.category_id, b.default_wallet_id, b.debt_id
    from public.bills b, h
    where b.household_id = h.id and b.is_active and b.next_due_on <= h.today + p_days
    union all
    select 'debt_due', d.id, d.name, d.due_on, (d.due_on - h.today)::int, null::bigint,
           false, 0, null::uuid, null::uuid, d.id
    from public.debts d, h
    where d.household_id = h.id and d.status = 'active' and d.due_on between h.today and h.today + p_days
    union all
    select 'auction', d.id, d.name, d.auction_on, (d.auction_on - h.today)::int, null::bigint,
           false, 0, null::uuid, null::uuid, d.id
    from public.debts d, h
    where d.household_id = h.id and d.status = 'active' and d.auction_on between h.today and h.today + p_days
  ) u
  order by 4, 3, 1;
$$;

-- ---------------------------------------------------------------------------
-- debt_progress(): every debt (closed ones too). paid = principal - outstanding (>= 0).
-- interest_paid_fy = interest in the current financial year (household fy_start_month, today in
-- household tz). remaining_months/est_payoff_on: reducing-balance estimate from emi_minor and the
-- rate (null without an EMI or when the EMI does not cover the interest).
-- ---------------------------------------------------------------------------
create or replace function public.debt_progress()
returns table (
  debt_id uuid, kind public.debt_kind, name text, lender text, status public.debt_status,
  principal_minor bigint, outstanding_minor bigint, paid_minor bigint, paid_pct numeric,
  interest_rate_bps integer, emi_minor bigint, tenure_months integer,
  interest_paid_fy_minor bigint, interest_paid_total_minor bigint,
  remaining_months integer, est_payoff_on date,
  start_on date, due_on date, auction_on date, days_to_auction integer,
  pledged_asset_id uuid, pledged_asset_name text
)
language sql stable set search_path = ''
as $$
  with h as (
    select hh.id, (now() at time zone hh.timezone)::date as today, hh.fy_start_month
    from public.households hh where hh.id = (select private.my_household_id())
  ),
  fy as (
    select h.id, h.today,
           make_date((extract(year from h.today)::int - case when extract(month from h.today)::int >= h.fy_start_month then 0 else 1 end),
                     h.fy_start_month, 1) as fy_start
    from h
  )
  select d.id, d.kind, d.name, d.lender, d.status, d.principal_minor, d.outstanding_minor,
         greatest(d.principal_minor - d.outstanding_minor, 0)::bigint,
         round(100.0 * greatest(d.principal_minor - d.outstanding_minor, 0) / d.principal_minor, 1),
         d.interest_rate_bps, d.emi_minor, d.tenure_months,
         i.fy::bigint, i.total::bigint,
         m.n, case when m.n is null then null else (fy.today + make_interval(months => m.n))::date end,
         d.start_on, d.due_on, d.auction_on, (d.auction_on - fy.today)::int,
         d.pledged_asset_id, a.name
  from fy
  join public.debts d on d.household_id = fy.id
  left join public.assets a on a.household_id = d.household_id and a.id = d.pledged_asset_id
  cross join lateral (
    select coalesce(sum(s.interest_minor), 0) as total,
           coalesce(sum(s.interest_minor) filter (where t.occurred_on >= fy.fy_start), 0) as fy
    from public.transactions t
    join public.debt_payment_splits s on s.transaction_id = t.id
    where t.household_id = fy.id and t.debt_id = d.id and t.deleted_at is null
  ) i
  cross join lateral (
    select case
      when d.status = 'closed' or d.outstanding_minor = 0 or d.emi_minor is null then null
      when coalesce(d.interest_rate_bps, 0) = 0 then ceil(d.outstanding_minor::numeric / d.emi_minor)::int
      when d.emi_minor::numeric <= d.outstanding_minor::numeric * d.interest_rate_bps / 120000 then null
      else ceil(-ln(1 - (d.interest_rate_bps / 120000.0) * d.outstanding_minor / d.emi_minor)
                / ln(1 + d.interest_rate_bps / 120000.0))::int
    end as n
  ) m
  order by (d.status = 'closed'), d.start_on, d.name;
$$;

-- Outstanding at the END of each month in [p_from, p_to], per debt that had started by then.
-- as-of value = current outstanding + principal paid after that date (so manual adjustments and
-- deleted payments are respected).
create or replace function public.debt_outstanding_series(p_from date, p_to date)
returns table (month date, debt_id uuid, debt_name text, outstanding_minor bigint)
language sql stable set search_path = ''
as $$
  select gs.m::date, d.id, d.name, (d.outstanding_minor + coalesce(l.later, 0))::bigint
  from generate_series(date_trunc('month', p_from), date_trunc('month', p_to), interval '1 month') gs(m)
  cross join lateral (select (gs.m + interval '1 month - 1 day')::date as me) e
  join public.debts d on d.household_id = (select private.my_household_id()) and d.start_on <= e.me
  left join lateral (
    select sum(s.principal_minor) as later
    from public.transactions t
    join public.debt_payment_splits s on s.transaction_id = t.id
    where t.household_id = d.household_id and t.debt_id = d.id and t.deleted_at is null
      and t.occurred_on > e.me
  ) l on true
  order by gs.m, d.name;
$$;

-- balance checks in [p_from, p_to] (by checked_on); member filter = wallet owner.
create or replace function public.balance_check_gaps(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  check_id uuid, wallet_id uuid, wallet_name text, member_id uuid, checked_on date,
  expected_minor bigint, actual_minor bigint, gap_minor bigint,
  resolution public.balance_check_resolution, adjustment_transaction_id uuid
)
language sql stable set search_path = ''
as $$
  select c.id, c.wallet_id, w.name, w.member_id, c.checked_on, c.expected_minor, c.actual_minor,
         c.expected_minor - c.actual_minor, c.resolution, c.adjustment_transaction_id
  from public.wallet_balance_checks c
  join public.wallets w on w.household_id = c.household_id and w.id = c.wallet_id
  where c.household_id = (select private.my_household_id())
    and c.checked_on between p_from and p_to
    and (p_wallet_ids is null or c.wallet_id = any (p_wallet_ids))
    and (p_member_ids is null or w.member_id = any (p_member_ids))
  order by c.checked_on desc, w.name, c.id;
$$;

-- Income per month x income category over the range (zero months included), with the category's
-- average / min / max monthly income across ALL months of the range (irregular income average).
create or replace function public.income_by_source(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  month date, category_id uuid, category_name text, amount_minor bigint, txn_count integer,
  avg_monthly_minor bigint, min_monthly_minor bigint, max_monthly_minor bigint
)
language sql stable set search_path = ''
as $$
  with agg as (
    select date_trunc('month', t.occurred_on)::date as m, t.category_id,
           sum(t.amount_minor)::bigint as amt, count(*)::int as n
    from public.transactions t
    where t.household_id = (select private.my_household_id())
      and t.deleted_at is null
      and t.kind = 'income'
      and t.occurred_on between p_from and p_to
      and (p_wallet_ids is null or t.wallet_id = any (p_wallet_ids))
      and (p_member_ids is null or t.member_id = any (p_member_ids))
    group by 1, 2
  ),
  cats as (select distinct a.category_id from agg a),
  grid as (
    select gs.m::date as m, c.id as cid, c.name as cname, coalesce(a.amt, 0) as amt, coalesce(a.n, 0) as n
    from generate_series(date_trunc('month', p_from), date_trunc('month', p_to), interval '1 month') gs(m)
    cross join cats
    join public.categories c on c.id = cats.category_id
    left join agg a on a.m = gs.m::date and a.category_id = c.id
  )
  select g.m, g.cid, g.cname, g.amt, g.n,
         round(avg(g.amt) over (partition by g.cid))::bigint,
         min(g.amt) over (partition by g.cid),
         max(g.amt) over (partition by g.cid)
  from grid g
  order by g.m, g.cname;
$$;

-- member x category totals (income and expense; only non-zero cells).
create or replace function public.member_category_matrix(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  member_id uuid, display_name text, category_id uuid, category_name text, kind public.category_kind,
  amount_minor bigint, txn_count integer
)
language sql stable set search_path = ''
as $$
  select m.id, m.display_name, c.id, c.name, c.kind, sum(t.amount_minor)::bigint, count(*)::int
  from public.transactions t
  join public.members m on m.household_id = t.household_id and m.id = t.member_id
  join public.categories c on c.household_id = t.household_id and c.id = t.category_id
  where t.household_id = (select private.my_household_id())
    and t.deleted_at is null
    and t.kind <> 'transfer'
    and t.occurred_on between p_from and p_to
    and (p_wallet_ids is null or t.wallet_id = any (p_wallet_ids))
    and (p_member_ids is null or t.member_id = any (p_member_ids))
  group by m.id, m.display_name, c.id, c.name, c.kind
  order by m.display_name, c.kind, sum(t.amount_minor) desc, c.name;
$$;

-- Year summary: category x 12 months starting at the month of p_fy_start. month_totals is a
-- 12-element array (index 1 = the FY's first month). avg_minor = total / months elapsed so far
-- (12 for a finished FY, at least 1).
create or replace function public.pivot_year(p_fy_start date)
returns table (
  category_id uuid, category_name text, group_key text, kind public.category_kind,
  month_totals bigint[], total_minor bigint, avg_minor bigint
)
language sql stable set search_path = ''
as $$
  with h as (
    select hh.id, (now() at time zone hh.timezone)::date as today
    from public.households hh where hh.id = (select private.my_household_id())
  ),
  fy as (
    select date_trunc('month', p_fy_start)::date as s,
           (date_trunc('month', p_fy_start) + interval '12 months')::date as e,
           h.id as hid,
           greatest(1, least(12,
             (extract(year from h.today)::int * 12 + extract(month from h.today)::int)
             - (extract(year from p_fy_start)::int * 12 + extract(month from p_fy_start)::int) + 1)) as elapsed
    from h
  ),
  per as (
    select t.category_id,
           ((extract(year from t.occurred_on)::int * 12 + extract(month from t.occurred_on)::int)
            - (extract(year from fy.s)::int * 12 + extract(month from fy.s)::int) + 1) as idx,
           sum(t.amount_minor)::bigint as amt
    from fy
    join public.transactions t on t.household_id = fy.hid
    where t.deleted_at is null and t.kind <> 'transfer'
      and t.occurred_on >= fy.s and t.occurred_on < fy.e
    group by 1, 2
  ),
  tot as (select p.category_id, sum(p.amt)::bigint as total from per p group by 1)
  select c.id, c.name, c.group_key, c.kind,
         (select array_agg(coalesce((select p.amt from per p where p.category_id = c.id and p.idx = g), 0)::bigint
                           order by g) from generate_series(1, 12) g),
         tot.total,
         round(tot.total::numeric / (select fy.elapsed from fy))::bigint
  from tot
  join public.categories c on c.id = tot.category_id
  order by c.kind, tot.total desc, c.name;
$$;

-- Budget vs actual for [p_from, p_to]. A budget month M belongs to the range when the cycle that
-- starts in M (M + cycle_start_day - 1) falls inside it; limits of several months are summed.
-- actual = expenses in the range (transfers/deleted excluded). Only budgeted categories returned.
create or replace function public.budget_vs_actual(p_from date, p_to date)
returns table (
  category_id uuid, category_name text, icon text, group_key text,
  limit_minor bigint, actual_minor bigint, remaining_minor bigint, pct_used numeric
)
language sql stable set search_path = ''
as $$
  with h as (
    select hh.id, hh.cycle_start_day from public.households hh
    where hh.id = (select private.my_household_id())
  ),
  lim as (
    select b.category_id, sum(b.limit_minor)::bigint as limit_minor
    from public.budgets b, h
    where b.household_id = h.id
      and b.month + (h.cycle_start_day - 1) between p_from and p_to
    group by b.category_id
  ),
  act as (
    select t.category_id, sum(t.amount_minor)::bigint as actual
    from public.transactions t
    where t.household_id = (select private.my_household_id())
      and t.deleted_at is null and t.kind = 'expense'
      and t.occurred_on between p_from and p_to
      and t.category_id in (select l.category_id from lim l)
    group by t.category_id
  )
  select c.id, c.name, c.icon, c.group_key, l.limit_minor, coalesce(a.actual, 0)::bigint,
         (l.limit_minor - coalesce(a.actual, 0))::bigint,
         round(100.0 * coalesce(a.actual, 0) / l.limit_minor, 1)
  from lim l
  join public.categories c on c.id = l.category_id
  left join act a on a.category_id = l.category_id
  order by 8 desc, c.name;
$$;

-- Net worth at the END of each month in [p_from, p_to]: assets (latest valuation on or before
-- month end; none yet = 0) by kind minus debts outstanding as of month end.
create or replace function public.net_worth_series(p_from date, p_to date)
returns table (
  month date, property_minor bigint, gold_minor bigint, savings_minor bigint,
  investment_minor bigint, vehicle_minor bigint, other_minor bigint,
  assets_minor bigint, debts_minor bigint, net_minor bigint
)
language sql stable set search_path = ''
as $$
  with hid as (select (select private.my_household_id()) as id),
  months as (
    select gs.m::date as m, (gs.m + interval '1 month - 1 day')::date as me
    from generate_series(date_trunc('month', p_from), date_trunc('month', p_to), interval '1 month') gs(m)
  ),
  av as (
    select mo.m, a.kind, coalesce(v.value_minor, 0) as val
    from months mo
    cross join hid
    join public.assets a on a.household_id = hid.id
    left join lateral (
      select av2.value_minor from public.asset_valuations av2
      where av2.household_id = a.household_id and av2.asset_id = a.id and av2.valued_on <= mo.me
      order by av2.valued_on desc limit 1
    ) v on true
  ),
  dv as (
    select mo.m, sum(d.outstanding_minor + coalesce(l.later, 0)) as debt
    from months mo
    cross join hid
    join public.debts d on d.household_id = hid.id and d.start_on <= mo.me
    left join lateral (
      select sum(s.principal_minor) as later
      from public.transactions t
      join public.debt_payment_splits s on s.transaction_id = t.id
      where t.household_id = d.household_id and t.debt_id = d.id and t.deleted_at is null
        and t.occurred_on > mo.me
    ) l on true
    group by mo.m
  ),
  ak as (
    select av.m,
      sum(av.val) filter (where av.kind = 'property') as property,
      sum(av.val) filter (where av.kind = 'gold') as gold,
      sum(av.val) filter (where av.kind = 'savings') as savings,
      sum(av.val) filter (where av.kind = 'investment') as investment,
      sum(av.val) filter (where av.kind = 'vehicle') as vehicle,
      sum(av.val) filter (where av.kind = 'other') as other,
      sum(av.val) as total
    from av group by av.m
  )
  select mo.m, coalesce(ak.property, 0)::bigint, coalesce(ak.gold, 0)::bigint,
         coalesce(ak.savings, 0)::bigint, coalesce(ak.investment, 0)::bigint,
         coalesce(ak.vehicle, 0)::bigint, coalesce(ak.other, 0)::bigint,
         coalesce(ak.total, 0)::bigint, coalesce(dv.debt, 0)::bigint,
         (coalesce(ak.total, 0) - coalesce(dv.debt, 0))::bigint
  from months mo
  left join ak on ak.m = mo.m
  left join dv on dv.m = mo.m
  order by mo.m;
$$;

-- Goals: a goal linked to a debt measures progress by the debt (paid = principal - outstanding),
-- otherwise by saved_minor. monthly_needed = remaining / months left until target_on (min 1).
create or replace function public.goal_progress()
returns table (
  goal_id uuid, name text, status public.goal_status, target_minor bigint, saved_minor bigint,
  remaining_minor bigint, pct numeric, target_on date, days_left integer,
  monthly_needed_minor bigint, debt_id uuid, is_reached boolean
)
language sql stable set search_path = ''
as $$
  with h as (
    select hh.id, (now() at time zone hh.timezone)::date as today
    from public.households hh where hh.id = (select private.my_household_id())
  )
  select g.id, g.name, g.status, g.target_minor, x.saved, greatest(g.target_minor - x.saved, 0)::bigint,
         round(least(100.0, 100.0 * x.saved / g.target_minor), 1),
         g.target_on, (g.target_on - h.today)::int,
         case when g.target_on is null or g.target_on <= h.today then null
              else ceil(greatest(g.target_minor - x.saved, 0)::numeric
                        / greatest(1, ((g.target_on - h.today) / 30)))::bigint end,
         g.debt_id, x.saved >= g.target_minor
  from h
  join public.goals g on g.household_id = h.id
  left join public.debts d on d.household_id = g.household_id and d.id = g.debt_id
  cross join lateral (
    select case when d.id is not null then greatest(d.principal_minor - d.outstanding_minor, 0)
                else g.saved_minor end::bigint as saved
  ) x
  order by (g.status <> 'active'), g.target_on nulls last, g.name;
$$;

-- ---------------------------------------------------------------------------
-- export_household(): every row of the caller's household as one jsonb document (JSON backup).
-- RLS-scoped (a member exports what they can read). Excludes invites, push tokens and the
-- notification log. Money stays in minor units.
-- ---------------------------------------------------------------------------
create or replace function public.export_household()
returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
begin
  if hid is null then raise exception 'not_in_household'; end if;
  return jsonb_build_object(
    'schema_version', 1,
    'exported_at', now(),
    'household', (select to_jsonb(h) from public.households h where h.id = hid),
    'settings', (select to_jsonb(s) from public.household_settings s where s.household_id = hid),
    'members', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at, x.id), '[]') from public.members x where x.household_id = hid),
    'member_preferences', (select coalesce(jsonb_agg(to_jsonb(x) order by x.member_id), '[]') from public.member_preferences x where x.household_id = hid),
    'wallets', (select coalesce(jsonb_agg(to_jsonb(x) order by x.name, x.id), '[]') from public.wallets x where x.household_id = hid),
    'categories', (select coalesce(jsonb_agg(to_jsonb(x) order by x.kind, x.sort_order, x.id), '[]') from public.categories x where x.household_id = hid),
    'transactions', (select coalesce(jsonb_agg(to_jsonb(x) order by x.occurred_on, x.id), '[]') from public.transactions x where x.household_id = hid),
    'debts', (select coalesce(jsonb_agg(to_jsonb(x) order by x.start_on, x.id), '[]') from public.debts x where x.household_id = hid),
    'debt_payment_splits', (select coalesce(jsonb_agg(to_jsonb(x) order by x.transaction_id), '[]') from public.debt_payment_splits x where x.household_id = hid),
    'bills', (select coalesce(jsonb_agg(to_jsonb(x) order by x.name, x.id), '[]') from public.bills x where x.household_id = hid),
    'assets', (select coalesce(jsonb_agg(to_jsonb(x) order by x.name, x.id), '[]') from public.assets x where x.household_id = hid),
    'asset_valuations', (select coalesce(jsonb_agg(to_jsonb(x) order by x.asset_id, x.valued_on), '[]') from public.asset_valuations x where x.household_id = hid),
    'wallet_balance_checks', (select coalesce(jsonb_agg(to_jsonb(x) order by x.checked_on, x.id), '[]') from public.wallet_balance_checks x where x.household_id = hid),
    'budgets', (select coalesce(jsonb_agg(to_jsonb(x) order by x.month, x.id), '[]') from public.budgets x where x.household_id = hid),
    'goals', (select coalesce(jsonb_agg(to_jsonb(x) order by x.name, x.id), '[]') from public.goals x where x.household_id = hid)
  );
end;
$$;

revoke execute on function
  public.upcoming_bills(int), public.debt_progress(), public.debt_outstanding_series(date, date),
  public.balance_check_gaps(date, date, uuid[], uuid[]), public.income_by_source(date, date, uuid[], uuid[]),
  public.member_category_matrix(date, date, uuid[], uuid[]), public.pivot_year(date),
  public.budget_vs_actual(date, date), public.net_worth_series(date, date), public.goal_progress(),
  public.export_household()
  from public, anon;
grant execute on function
  public.upcoming_bills(int), public.debt_progress(), public.debt_outstanding_series(date, date),
  public.balance_check_gaps(date, date, uuid[], uuid[]), public.income_by_source(date, date, uuid[], uuid[]),
  public.member_category_matrix(date, date, uuid[], uuid[]), public.pivot_year(date),
  public.budget_vs_actual(date, date), public.net_worth_series(date, date), public.goal_progress(),
  public.export_household()
  to authenticated;
