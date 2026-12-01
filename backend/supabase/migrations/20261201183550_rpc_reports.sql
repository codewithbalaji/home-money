-- Report RPCs. All security invoker (RLS applies), stable, language sql.
-- Shared filter signature (F): (p_from date, p_to date, p_wallet_ids uuid[] default null,
--                               p_member_ids uuid[] default null)   -- both bounds inclusive
-- Household is derived from the caller's membership via private.my_household_id().
-- Transfers never count as income/expense; soft-deleted rows are always excluded.
-- Wallet filter: income/expense match wallet_id; transfers match either end.
-- Bodies deliberately keep `t.household_id = (select private.my_household_id())` as the leading
-- predicate so the (household_id, occurred_on) index drives the scan (see tests/90_perf_*).

create or replace function public.period_summary(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  income_minor bigint, expense_minor bigint, net_minor bigint,
  transfers_minor bigint, txn_count integer, transfer_count integer
)
language sql stable set search_path = ''
as $$
  select
    coalesce(sum(t.amount_minor) filter (where t.kind = 'income'), 0)::bigint,
    coalesce(sum(t.amount_minor) filter (where t.kind = 'expense'), 0)::bigint,
    (coalesce(sum(t.amount_minor) filter (where t.kind = 'income'), 0)
     - coalesce(sum(t.amount_minor) filter (where t.kind = 'expense'), 0))::bigint,
    coalesce(sum(t.amount_minor) filter (where t.kind = 'transfer'), 0)::bigint,
    (count(*) filter (where t.kind <> 'transfer'))::int,
    (count(*) filter (where t.kind = 'transfer'))::int
  from public.transactions t
  where t.household_id = (select private.my_household_id())
    and t.deleted_at is null
    and t.occurred_on between p_from and p_to
    and (p_wallet_ids is null or t.wallet_id = any (p_wallet_ids) or t.to_wallet_id = any (p_wallet_ids))
    and (p_member_ids is null or t.member_id = any (p_member_ids));
$$;

-- Fixed vs everyday expense rule: an expense is "fixed" when its category's group_key is
-- 'home' or 'loans', or its name is one of Electricity / Gas / Water / WiFi / Mobile recharge /
-- Maintenance / Home loan EMI / Gold loan / Other EMI (case-insensitive). Everything else is
-- "everyday". Months are calendar months of occurred_on; empty months are returned as zeros.
create or replace function public.cashflow_series(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  month date, income_minor bigint, expense_minor bigint,
  fixed_expense_minor bigint, everyday_expense_minor bigint, net_minor bigint
)
language sql stable set search_path = ''
as $$
  with agg as (
    select
      date_trunc('month', t.occurred_on)::date as m,
      sum(t.amount_minor) filter (where t.kind = 'income') as income,
      sum(t.amount_minor) filter (where t.kind = 'expense' and fx.is_fixed) as fixed,
      sum(t.amount_minor) filter (where t.kind = 'expense' and not fx.is_fixed) as everyday
    from public.transactions t
    left join public.categories c on c.household_id = t.household_id and c.id = t.category_id
    cross join lateral (
      select coalesce(
        c.group_key in ('home', 'loans')
        or lower(c.name) in ('electricity', 'gas', 'water', 'wifi', 'mobile recharge',
                             'maintenance', 'home loan emi', 'gold loan', 'other emi'),
        false) as is_fixed
    ) fx
    where t.household_id = (select private.my_household_id())
      and t.deleted_at is null
      and t.kind <> 'transfer'
      and t.occurred_on between p_from and p_to
      and (p_wallet_ids is null or t.wallet_id = any (p_wallet_ids))
      and (p_member_ids is null or t.member_id = any (p_member_ids))
    group by 1
  )
  select
    gs.m::date,
    coalesce(a.income, 0)::bigint,
    (coalesce(a.fixed, 0) + coalesce(a.everyday, 0))::bigint,
    coalesce(a.fixed, 0)::bigint,
    coalesce(a.everyday, 0)::bigint,
    (coalesce(a.income, 0) - coalesce(a.fixed, 0) - coalesce(a.everyday, 0))::bigint
  from generate_series(date_trunc('month', p_from), date_trunc('month', p_to), interval '1 month')
         as gs(m)
  left join agg a on a.m = gs.m::date
  order by gs.m;
$$;

create or replace function public.category_breakdown(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  category_id uuid, category_name text, icon text, group_key text, kind public.category_kind,
  amount_minor bigint, share_pct numeric, txn_count integer
)
language sql stable set search_path = ''
as $$
  with agg as (
    select t.category_id, sum(t.amount_minor)::bigint as amount, count(*)::int as n
    from public.transactions t
    where t.household_id = (select private.my_household_id())
      and t.deleted_at is null
      and t.kind <> 'transfer'
      and t.occurred_on between p_from and p_to
      and (p_wallet_ids is null or t.wallet_id = any (p_wallet_ids))
      and (p_member_ids is null or t.member_id = any (p_member_ids))
    group by t.category_id
  )
  select c.id, c.name, c.icon, c.group_key, c.kind, a.amount,
         round(100.0 * a.amount / nullif(sum(a.amount) over (partition by c.kind), 0), 1),
         a.n
  from agg a
  join public.categories c on c.id = a.category_id
  order by c.kind, a.amount desc, c.name;
$$;

create or replace function public.member_breakdown(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  member_id uuid, display_name text, color text, income_minor bigint, expense_minor bigint,
  top_category_id uuid, top_category_name text
)
language sql stable set search_path = ''
as $$
  with base as (
    select t.member_id, t.kind, t.category_id, t.amount_minor
    from public.transactions t
    where t.household_id = (select private.my_household_id())
      and t.deleted_at is null
      and t.kind <> 'transfer'
      and t.occurred_on between p_from and p_to
      and (p_wallet_ids is null or t.wallet_id = any (p_wallet_ids))
      and (p_member_ids is null or t.member_id = any (p_member_ids))
  ),
  per_member as (
    select b.member_id,
           sum(b.amount_minor) filter (where b.kind = 'income') as income,
           sum(b.amount_minor) filter (where b.kind = 'expense') as expense
    from base b group by b.member_id
  ),
  top_cat as (
    select distinct on (x.member_id) x.member_id, x.category_id
    from (select b.member_id, b.category_id, sum(b.amount_minor) as amt
          from base b where b.kind = 'expense' group by b.member_id, b.category_id) x
    order by x.member_id, x.amt desc, x.category_id
  )
  select m.id, m.display_name, m.color,
         coalesce(pm.income, 0)::bigint, coalesce(pm.expense, 0)::bigint,
         tc.category_id, c.name
  from public.members m
  left join per_member pm on pm.member_id = m.id
  left join top_cat tc on tc.member_id = m.id
  left join public.categories c on c.id = tc.category_id
  where m.household_id = (select private.my_household_id())
    and (p_member_ids is null or m.id = any (p_member_ids))
  order by coalesce(pm.expense, 0) desc, m.display_name;
$$;

-- Expense per day (income/transfers excluded); only days with spending are returned.
create or replace function public.daily_spend(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null
) returns table (
  day date, total_minor bigint, txn_count integer, top_category_id uuid, top_category_name text
)
language sql stable set search_path = ''
as $$
  with per_cat as (
    select t.occurred_on as day, t.category_id,
           sum(t.amount_minor) as amt, count(*) as n
    from public.transactions t
    where t.household_id = (select private.my_household_id())
      and t.deleted_at is null
      and t.kind = 'expense'
      and t.occurred_on between p_from and p_to
      and (p_wallet_ids is null or t.wallet_id = any (p_wallet_ids))
      and (p_member_ids is null or t.member_id = any (p_member_ids))
    group by t.occurred_on, t.category_id
  ),
  ranked as (
    select pc.*, sum(pc.amt) over (partition by pc.day) as total,
           sum(pc.n) over (partition by pc.day) as cnt,
           row_number() over (partition by pc.day order by pc.amt desc, pc.category_id) as rn
    from per_cat pc
  )
  select r.day, r.total::bigint, r.cnt::int, r.category_id, c.name
  from ranked r
  left join public.categories c on c.id = r.category_id
  where r.rn = 1
  order by r.day;
$$;

-- opening + income - expense - transfers out + transfers in, for every wallet of the household,
-- up to and including p_on (null = today in the household timezone).
create or replace function public.wallet_balances(p_on date default null)
returns table (
  wallet_id uuid, name text, kind public.wallet_kind, member_id uuid, is_archived boolean,
  opening_balance_minor bigint, balance_minor bigint
)
language sql stable set search_path = ''
as $$
  with h as (
    select hh.id, coalesce(p_on, (now() at time zone hh.timezone)::date) as on_date
    from public.households hh where hh.id = (select private.my_household_id())
  ),
  flows as (
    select t.wallet_id as wid,
           case when t.kind = 'income' then t.amount_minor else -t.amount_minor end as delta
    from public.transactions t, h
    where t.household_id = h.id and t.deleted_at is null and t.occurred_on <= h.on_date
    union all
    select t.to_wallet_id, t.amount_minor
    from public.transactions t, h
    where t.household_id = h.id and t.deleted_at is null and t.occurred_on <= h.on_date
      and t.to_wallet_id is not null
  ),
  sums as (select f.wid, sum(f.delta) as net from flows f group by f.wid)
  select w.id, w.name, w.kind, w.member_id, w.is_archived, w.opening_balance_minor,
         (w.opening_balance_minor + coalesce(s.net, 0))::bigint
  from public.wallets w
  left join sums s on s.wid = w.id
  where w.household_id = (select private.my_household_id())
  order by w.is_archived, w.name, w.id;
$$;

-- Category usage for "most frequent first" chips in Quick Add (default: last 90 days).
create or replace function public.category_usage_counts(p_since date default null)
returns table (category_id uuid, use_count integer)
language sql stable set search_path = ''
as $$
  select t.category_id, count(*)::int
  from public.transactions t
  where t.household_id = (select private.my_household_id())
    and t.deleted_at is null
    and t.category_id is not null
    and t.occurred_on >= coalesce(p_since, current_date - 90)
  group by t.category_id
  order by count(*) desc;
$$;

revoke execute on function
  public.period_summary(date, date, uuid[], uuid[]),
  public.cashflow_series(date, date, uuid[], uuid[]),
  public.category_breakdown(date, date, uuid[], uuid[]),
  public.member_breakdown(date, date, uuid[], uuid[]),
  public.daily_spend(date, date, uuid[], uuid[]),
  public.wallet_balances(date),
  public.category_usage_counts(date)
  from public, anon;
grant execute on function
  public.period_summary(date, date, uuid[], uuid[]),
  public.cashflow_series(date, date, uuid[], uuid[]),
  public.category_breakdown(date, date, uuid[], uuid[]),
  public.member_breakdown(date, date, uuid[], uuid[]),
  public.daily_spend(date, date, uuid[], uuid[]),
  public.wallet_balances(date),
  public.category_usage_counts(date)
  to authenticated;
