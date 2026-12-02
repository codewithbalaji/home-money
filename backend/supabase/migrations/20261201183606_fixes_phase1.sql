-- Phase 1 deferred fixes: last-admin protection, member_preferences for managed members,
-- "Unlogged spend" system category, cashflow_series honoring cycle_start_day.
-- Stable error code raised: last_admin.

-- ---------------------------------------------------------------------------
-- Last active admin cannot be demoted, deactivated or deleted.
-- ---------------------------------------------------------------------------
create or replace function private.members_last_admin_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role <> 'admin' or not old.is_active then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.role = 'admin' and new.is_active then
    return new;
  end if;
  -- whole household being deleted (cascade): allowed
  if tg_op = 'DELETE' and not exists (select 1 from public.households h where h.id = old.household_id) then
    return old;
  end if;
  if not exists (
    select 1 from public.members m
    where m.household_id = old.household_id and m.id <> old.id and m.role = 'admin' and m.is_active
  ) then
    raise exception 'last_admin';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger members_last_admin_guard before update of role, is_active or delete on public.members
  for each row execute function private.members_last_admin_guard();

-- ---------------------------------------------------------------------------
-- Preferences row for managed (login-less) members, created by add_managed_member.
-- ---------------------------------------------------------------------------
create or replace function private.create_member_preferences(hid uuid, mid uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.member_preferences (member_id, household_id, date_format, time_format, number_system)
  select mid, hid, d.date_format, d.time_format, d.number_system
  from public.households h, private.country_defaults(h.country_code) d
  where h.id = hid
  on conflict (member_id) do nothing;
$$;

create or replace function public.add_managed_member(p_display_name text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
  mid uuid;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  if not private.is_household_admin(hid) then raise exception 'not_admin'; end if;
  if coalesce(trim(p_display_name), '') = '' then raise exception 'invalid_argument'; end if;
  insert into public.members (household_id, user_id, display_name, role, color)
  values (hid, null, trim(p_display_name), 'member', private.next_member_color(hid))
  returning id into mid;
  perform private.create_default_wallets(hid, mid, false);
  perform private.create_member_preferences(hid, mid);
  return mid;
end;
$$;

-- backfill
insert into public.member_preferences (member_id, household_id, date_format, time_format, number_system)
select m.id, m.household_id, d.date_format, d.time_format, d.number_system
from public.members m
join public.households h on h.id = m.household_id
cross join lateral private.country_defaults(h.country_code) d
where not exists (select 1 from public.member_preferences p where p.member_id = m.id);

-- ---------------------------------------------------------------------------
-- "Unlogged spend" system category (target of adjust_balance_check).
-- ---------------------------------------------------------------------------
create or replace function private.seed_default_categories(hid uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.categories (household_id, kind, name, group_key, icon, sort_order, is_system)
  select hid, v.kind::public.category_kind, v.name, v.grp, v.icon, v.ord, true
  from (values
    ('expense', 'Grocery',               'food',      'shopping-basket',  1),
    ('expense', 'Vegetables & Milk',     'food',      'carrot',           2),
    ('expense', 'Food outside',          'food',      'utensils',         3),
    ('expense', 'Snacks & Tea',          'food',      'coffee',           4),
    ('expense', 'Electricity',           'home',      'zap',              5),
    ('expense', 'Gas',                   'home',      'flame',            6),
    ('expense', 'Water',                 'home',      'droplet',          7),
    ('expense', 'WiFi',                  'home',      'wifi',             8),
    ('expense', 'Mobile recharge',       'home',      'smartphone',       9),
    ('expense', 'Maintenance',           'home',      'building-2',      10),
    ('expense', 'Petrol',                'transport', 'fuel',            11),
    ('expense', 'Auto/Bus',              'transport', 'bus',             12),
    ('expense', 'Home loan EMI',         'loans',     'house',           13),
    ('expense', 'Gold loan',             'loans',     'coins',           14),
    ('expense', 'Other EMI',             'loans',     'credit-card',     15),
    ('expense', 'Education fees',        'education', 'graduation-cap',  16),
    ('expense', 'Books & stationery',    'education', 'book-open',       17),
    ('expense', 'Shopping – Clothes',    'personal',  'shirt',           18),
    ('expense', 'Shopping – Beauty',     'personal',  'sparkles',        19),
    ('expense', 'Online orders',         'personal',  'package',         20),
    ('expense', 'Medical',               'health',    'stethoscope',     21),
    ('expense', 'Functions & Gifts',     'functions', 'gift',            22),
    ('expense', 'Temple & Donations',    'functions', 'hand-heart',      23),
    ('expense', 'Repairs',               'other',     'wrench',          24),
    ('expense', 'Gold purchase',         'gold',      'gem',             25),
    ('expense', 'Savings/Investment',    'savings',   'piggy-bank',      26),
    ('expense', 'Other',                 'other',     'tag',             27),
    ('expense', 'Unlogged spend',        'other',     'circle-help',     28),
    ('income',  'Salary',                'other',     'briefcase',        1),
    ('income',  'Business/Freelance',    'other',     'laptop',           2),
    ('income',  'Rent',                  'other',     'key-round',        3),
    ('income',  'Interest',              'other',     'percent',          4),
    ('income',  'Gift received',         'other',     'gift',             5),
    ('income',  'Other',                 'other',     'tag',              6)
  ) as v(kind, name, grp, icon, ord);
$$;

insert into public.categories (household_id, kind, name, group_key, icon, sort_order, is_system)
select h.id, 'expense', 'Unlogged spend', 'other', 'circle-help', 28, true
from public.households h
on conflict (household_id, kind, name) do nothing;

-- ---------------------------------------------------------------------------
-- cashflow_series: honor the household cycle (cycle_start_day).
-- New trailing param p_cycle_start_day (null = the household's cycle_start_day; 1 = calendar
-- months). A cycle is labelled by the first of the month it STARTS in (cycle day 5: Nov 5 - Dec 4
-- is "Nov"). Default households (cycle day 1) behave exactly as before. The caller still chooses
-- p_from/p_to; rows outside it are excluded (first/last cycle may be partial).
-- ---------------------------------------------------------------------------
drop function public.cashflow_series(date, date, uuid[], uuid[]);
create or replace function public.cashflow_series(
  p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null,
  p_cycle_start_day int default null
) returns table (
  month date, income_minor bigint, expense_minor bigint,
  fixed_expense_minor bigint, everyday_expense_minor bigint, net_minor bigint
)
language sql stable set search_path = ''
as $$
  with cfg as (
    select coalesce(p_cycle_start_day, h.cycle_start_day, 1) - 1 as shift
    from public.households h where h.id = (select private.my_household_id())
  ),
  agg as (
    select
      date_trunc('month', t.occurred_on - cfg.shift)::date as m,
      sum(t.amount_minor) filter (where t.kind = 'income') as income,
      sum(t.amount_minor) filter (where t.kind = 'expense' and fx.is_fixed) as fixed,
      sum(t.amount_minor) filter (where t.kind = 'expense' and not fx.is_fixed) as everyday
    from public.transactions t
    cross join cfg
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
  from cfg,
       generate_series(date_trunc('month', p_from - cfg.shift), date_trunc('month', p_to - cfg.shift),
                       interval '1 month') as gs(m)
  left join agg a on a.m = gs.m::date
  order by gs.m;
$$;
revoke execute on function public.cashflow_series(date, date, uuid[], uuid[], int) from public, anon;
grant execute on function public.cashflow_series(date, date, uuid[], uuid[], int) to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
