-- households, household_settings, members, member_preferences, invites + RLS helpers.

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  country_code char(2) not null default 'IN',
  currency_code char(3) not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  locale text not null default 'en-IN',
  fy_start_month smallint not null default 4 check (fy_start_month between 1 and 12),
  week_start smallint not null default 1 check (week_start between 0 and 6),
  cycle_start_day smallint not null default 1 check (cycle_start_day between 1 and 28),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- null user_id = managed member (no login). One household per user (MVP).
  user_id uuid unique references auth.users (id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role public.member_role not null default 'member',
  color text not null default 'cat-home',
  avatar_emoji text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- target of composite FKs that force "same household" on referencing rows
  unique (household_id, id)
);
create index members_household_user_idx on public.members (household_id, user_id);

create table public.household_settings (
  household_id uuid primary key references public.households (id) on delete cascade,
  gold_unit public.gold_unit not null default 'sovereign',
  gold_rate_22k_minor_per_g bigint check (gold_rate_22k_minor_per_g >= 0),
  gold_rate_24k_minor_per_g bigint check (gold_rate_24k_minor_per_g >= 0),
  gold_rate_updated_on date,
  personal_spend_visibility public.personal_spend_visibility not null default 'everyone',
  require_note_above_minor bigint check (require_note_above_minor >= 0),
  default_reminder_time time not null default '21:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  expires_at timestamptz not null default now() + interval '7 days',
  created_by uuid not null,
  used_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, created_by) references public.members (household_id, id),
  foreign key (household_id, used_by) references public.members (household_id, id)
);
create index invites_household_idx on public.invites (household_id);
create index invites_created_by_idx on public.invites (household_id, created_by);
create index invites_used_by_idx on public.invites (household_id, used_by) where used_by is not null;

-- ---------------------------------------------------------------------------
-- RLS helpers (DATA_MODEL §4). stable + security definer + empty search_path.
-- ---------------------------------------------------------------------------
create or replace function private.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members m
    where m.household_id = hid and m.user_id = (select auth.uid()) and m.is_active
  );
$$;

create or replace function private.is_household_admin(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members m
    where m.household_id = hid and m.user_id = (select auth.uid()) and m.is_active
      and m.role = 'admin'
  );
$$;

-- The caller's household (one per user). Hot-table policies use
-- `household_id = (select private.my_household_id())` so Postgres evaluates it ONCE (InitPlan)
-- and can drive an index scan on household_id, instead of calling a function per row.
create or replace function private.my_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.household_id from public.members m
  where m.user_id = (select auth.uid()) and m.is_active
  limit 1;
$$;

-- The caller's member id inside a household (null if not a member).
create or replace function private.current_member_id(hid uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.members m
  where m.household_id = hid and m.user_id = (select auth.uid()) and m.is_active
  limit 1;
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Member guard: user_id/household_id are immutable; only admins change role/is_active.
-- ---------------------------------------------------------------------------
create or replace function private.members_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.household_id is distinct from old.household_id or new.user_id is distinct from old.user_id then
    raise exception 'members.household_id and members.user_id are immutable';
  end if;
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and not private.is_household_admin(old.household_id) then
    raise exception 'only an admin can change role or active status';
  end if;
  return new;
end;
$$;
create trigger members_guard before update on public.members
  for each row execute function private.members_guard();

create table public.member_preferences (
  member_id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  locale text,
  -- null = fall through to household / country preset (resolvePrefs in src/locale)
  date_format public.date_format,
  time_format public.time_format,
  number_system public.number_system,
  compact_amounts boolean not null default true,
  theme public.theme not null default 'system',
  start_screen public.start_screen not null default 'home',
  default_wallet_id uuid,
  default_payment_method public.payment_method not null default 'upi',
  hide_amounts boolean not null default false,
  app_lock public.app_lock not null default 'none',
  haptics boolean not null default true,
  notify_daily_nudge boolean not null default true,
  daily_nudge_time time,
  notify_bills boolean not null default true,
  notify_debt_dates boolean not null default true,
  notify_monthly_summary boolean not null default true,
  quiet_hours_start time default '22:30',
  quiet_hours_end time default '07:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, member_id) references public.members (household_id, id) on delete cascade
);
create index member_preferences_household_idx on public.member_preferences (household_id);

-- updated_at triggers
create trigger households_updated before update on public.households
  for each row execute function private.set_updated_at();
create trigger household_settings_updated before update on public.household_settings
  for each row execute function private.set_updated_at();
create trigger members_updated before update on public.members
  for each row execute function private.set_updated_at();
create trigger invites_updated before update on public.invites
  for each row execute function private.set_updated_at();
create trigger member_preferences_updated before update on public.member_preferences
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.households enable row level security;
alter table public.household_settings enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.member_preferences enable row level security;

-- households: created only via create_household(); no insert policy.
create policy households_select on public.households for select to authenticated
  using (id = (select private.my_household_id()));
create policy households_update on public.households for update to authenticated
  using (private.is_household_admin(id)) with check (private.is_household_admin(id));
create policy households_delete on public.households for delete to authenticated
  using (private.is_household_admin(id));

create policy household_settings_select on public.household_settings for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy household_settings_update on public.household_settings for update to authenticated
  using (private.is_household_admin(household_id))
  with check (private.is_household_admin(household_id));
create policy household_settings_delete on public.household_settings for delete to authenticated
  using (private.is_household_admin(household_id));

-- members: everyone reads; admin manages managed (login-less) members; a member may edit
-- their own display fields (role/is_active guarded by trigger). Members with logins are
-- created by create_household / join_household (security definer).
create policy members_select on public.members for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy members_insert on public.members for insert to authenticated
  with check (private.is_household_admin(household_id) and user_id is null);
create policy members_update on public.members for update to authenticated
  using (private.is_household_admin(household_id) or user_id = (select auth.uid()))
  with check (private.is_household_admin(household_id) or user_id = (select auth.uid()));
create policy members_delete on public.members for delete to authenticated
  using (private.is_household_admin(household_id));

create policy invites_select on public.invites for select to authenticated
  using (private.is_household_admin(household_id));
create policy invites_insert on public.invites for insert to authenticated
  with check (
    private.is_household_admin(household_id)
    and created_by = private.current_member_id(household_id)
  );
create policy invites_update on public.invites for update to authenticated
  using (private.is_household_admin(household_id))
  with check (private.is_household_admin(household_id));
create policy invites_delete on public.invites for delete to authenticated
  using (private.is_household_admin(household_id));

-- member_preferences: household reads; a member writes only their own row.
create policy member_preferences_select on public.member_preferences for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy member_preferences_insert on public.member_preferences for insert to authenticated
  with check (member_id = private.current_member_id(household_id));
create policy member_preferences_update on public.member_preferences for update to authenticated
  using (member_id = private.current_member_id(household_id))
  with check (member_id = private.current_member_id(household_id));

-- Table privileges: signed-in users only (anon gets nothing).
revoke all on public.households, public.household_settings, public.members, public.invites,
  public.member_preferences from anon;
