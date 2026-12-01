-- Household lifecycle RPCs: create / join / invite / managed member / my_context.
-- Error messages are stable machine-readable codes (the TS ApiError maps them):
--   not_authenticated, already_in_household, invalid_argument, invalid_invite_code,
--   invite_expired, invite_used, not_admin, not_in_household, invite_code_generation_failed

-- Country defaults. MUST match backend/src/locale/presets.ts (SETTINGS.md §1).
create or replace function private.country_defaults(p_country text)
returns table (
  date_format public.date_format,
  time_format public.time_format,
  number_system public.number_system,
  gold_unit public.gold_unit
)
language sql
immutable
set search_path = ''
as $$
  select
    case upper(p_country) when 'US' then 'MDY_SLASH' else 'DMY_SLASH' end::public.date_format,
    case upper(p_country) when 'GB' then 'h24' else 'h12' end::public.time_format,
    case upper(p_country) when 'IN' then 'indian' else 'international' end::public.number_system,
    case upper(p_country) when 'IN' then 'sovereign' else 'gram' end::public.gold_unit;
$$;

-- Default categories (DATA_MODEL §2). Order = sort_order.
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
    ('income',  'Salary',                'other',     'briefcase',        1),
    ('income',  'Business/Freelance',    'other',     'laptop',           2),
    ('income',  'Rent',                  'other',     'key-round',        3),
    ('income',  'Interest',              'other',     'percent',          4),
    ('income',  'Gift received',         'other',     'gift',             5),
    ('income',  'Other',                 'other',     'tag',              6)
  ) as v(kind, name, grp, icon, ord);
$$;

-- Default wallets for a member; returns the bank (UPI) wallet id when requested.
create or replace function private.create_default_wallets(hid uuid, mid uuid, with_bank boolean)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  bank_id uuid;
begin
  insert into public.wallets (household_id, member_id, name, kind) values (hid, mid, 'Cash', 'cash');
  if with_bank then
    insert into public.wallets (household_id, member_id, name, kind)
      values (hid, mid, 'Bank (UPI)', 'bank') returning id into bank_id;
  end if;
  return bank_id;
end;
$$;

create or replace function private.next_member_color(hid uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select (array['cat-home','cat-food','cat-personal','cat-transport','cat-health','cat-gold',
                'cat-education','cat-functions'])[
    1 + (select count(*)::int from public.members m where m.household_id = hid) % 8];
$$;

create or replace function public.create_household(
  p_name text,
  p_country_code text,
  p_currency_code text,
  p_timezone text,
  p_locale text,
  p_fy_start_month int,
  p_week_start int,
  p_display_name text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  hid uuid;
  mid uuid;
  bank_id uuid;
  d record;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.members where user_id = uid) then
    raise exception 'already_in_household';
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_display_name), '') = '' then
    raise exception 'invalid_argument';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'invalid_argument: unknown timezone';
  end if;

  select * into d from private.country_defaults(p_country_code);

  insert into public.households (name, country_code, currency_code, timezone, locale,
                                 fy_start_month, week_start)
  values (trim(p_name), upper(p_country_code), upper(p_currency_code), p_timezone, p_locale,
          p_fy_start_month, p_week_start)
  returning id into hid;

  insert into public.household_settings (household_id, gold_unit) values (hid, d.gold_unit);

  insert into public.members (household_id, user_id, display_name, role, color)
  values (hid, uid, trim(p_display_name), 'admin', private.next_member_color(hid))
  returning id into mid;

  perform private.seed_default_categories(hid);
  bank_id := private.create_default_wallets(hid, mid, true);

  insert into public.member_preferences (member_id, household_id, locale, date_format, time_format,
                                         number_system, default_wallet_id)
  values (mid, hid, null, d.date_format, d.time_format, d.number_system, bank_id);

  return hid;
end;
$$;

create or replace function public.join_household(p_code text, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  inv public.invites;
  mid uuid;
  bank_id uuid;
  d record;
  hh public.households;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.members where user_id = uid) then
    raise exception 'already_in_household';
  end if;
  if coalesce(trim(p_display_name), '') = '' then raise exception 'invalid_argument'; end if;

  select * into inv from public.invites where code = upper(trim(p_code)) for update;
  if not found then raise exception 'invalid_invite_code'; end if;
  if inv.used_by is not null then raise exception 'invite_used'; end if;
  if inv.expires_at <= now() then raise exception 'invite_expired'; end if;

  select * into hh from public.households where id = inv.household_id;
  select * into d from private.country_defaults(hh.country_code);

  insert into public.members (household_id, user_id, display_name, role, color)
  values (inv.household_id, uid, trim(p_display_name), 'member',
          private.next_member_color(inv.household_id))
  returning id into mid;

  bank_id := private.create_default_wallets(inv.household_id, mid, true);

  insert into public.member_preferences (member_id, household_id, locale, date_format, time_format,
                                         number_system, default_wallet_id)
  values (mid, inv.household_id, null, d.date_format, d.time_format, d.number_system, bank_id);

  update public.invites set used_by = mid where id = inv.id;
  return inv.household_id;
end;
$$;

-- Admin only (RLS also enforces it). 6 chars, no 0/O/1/I/L; unique; valid 7 days.
create or replace function public.create_invite()
returns text
language plpgsql
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  hid uuid := (select private.my_household_id());
  mid uuid;
  bytes bytea;
  code text;
  attempt int := 0;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  if not private.is_household_admin(hid) then raise exception 'not_admin'; end if;
  mid := private.current_member_id(hid);
  loop
    attempt := attempt + 1;
    bytes := extensions.gen_random_bytes(6);
    code := '';
    for i in 0..5 loop
      code := code || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
    end loop;
    begin
      insert into public.invites (household_id, code, created_by) values (hid, code, mid);
      return code;
    exception when unique_violation then
      if attempt >= 10 then raise exception 'invite_code_generation_failed'; end if;
    end;
  end loop;
  return null;  -- unreachable (loop returns or raises); keeps db lint clean
end;
$$;

-- Login-less member with a default Cash wallet. Admin only.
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
  return mid;
end;
$$;

-- One round trip for app start: household + settings + me + my preferences (null if not joined).
create or replace function public.my_context()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(ctx) from (
    select
      to_jsonb(h) as household,
      to_jsonb(hs) as settings,
      to_jsonb(m) as member,
      to_jsonb(mp) as preferences
    from public.members m
    join public.households h on h.id = m.household_id
    join public.household_settings hs on hs.household_id = m.household_id
    left join public.member_preferences mp on mp.member_id = m.id
    where m.user_id = (select auth.uid()) and m.is_active
    limit 1
  ) ctx;
$$;

-- RPCs are for signed-in users only.
revoke execute on function public.create_household(text, text, text, text, text, int, int, text),
  public.join_household(text, text), public.create_invite(), public.add_managed_member(text),
  public.my_context() from public, anon;
grant execute on function public.create_household(text, text, text, text, text, int, int, text),
  public.join_household(text, text), public.create_invite(), public.add_managed_member(text),
  public.my_context() to authenticated;

-- helpers in private are internal: signed-in role only.
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
