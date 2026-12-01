-- Phase 4: account deletion (members_guard fix, last-admin check) and household deletion with a
-- 7-day grace period (request / cancel RPCs + daily pg_cron purge).
-- Stable error codes raised: last_admin, name_mismatch, not_admin, not_in_household.

-- ---------------------------------------------------------------------------
-- Account deletion. Deleting an auth user fires the FK action `members.user_id ON DELETE SET NULL`,
-- which UPDATEs the member row and used to be rejected by members_guard ("user_id is immutable").
-- Allow exactly that transition (user_id -> null) when the auth user no longer exists. The member
-- row stays as a managed (login-less) member: the data stays with the household.
-- ---------------------------------------------------------------------------
create or replace function private.auth_user_exists(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = uid);
$$;
revoke execute on function private.auth_user_exists(uuid) from public, anon;
grant execute on function private.auth_user_exists(uuid) to authenticated;

create or replace function private.members_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.household_id is distinct from old.household_id then
    raise exception 'members.household_id and members.user_id are immutable';
  end if;
  if new.user_id is distinct from old.user_id
     and not (old.user_id is not null and new.user_id is null
              and not private.auth_user_exists(old.user_id)) then
    raise exception 'members.household_id and members.user_id are immutable';
  end if;
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and not private.is_household_admin(old.household_id) then
    raise exception 'only an admin can change role or active status';
  end if;
  return new;
end;
$$;

-- Why this user may not delete their account right now: 'last_admin' when they are the last active
-- admin of a household that still has other active members with a login; null when deletion is fine.
create or replace function public.account_deletion_blocker(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select 'last_admin'
  where exists (
    select 1 from public.members me
    where me.user_id = p_user_id and me.is_active and me.role = 'admin'
      and not exists (
        select 1 from public.members o
        where o.household_id = me.household_id and o.id <> me.id and o.is_active and o.role = 'admin'
      )
      and exists (
        select 1 from public.members o
        where o.household_id = me.household_id and o.id <> me.id and o.is_active and o.user_id is not null
      )
  );
$$;
revoke execute on function public.account_deletion_blocker(uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_blocker(uuid) to service_role;

-- Same check for the signed-in caller (lets the UI warn before calling the Edge Function).
create or replace function public.my_account_deletion_blocker()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.account_deletion_blocker((select auth.uid()));
$$;
revoke execute on function public.my_account_deletion_blocker() from public, anon;
grant execute on function public.my_account_deletion_blocker() to authenticated;

-- ---------------------------------------------------------------------------
-- Household deletion with a 7-day grace period.
-- ---------------------------------------------------------------------------
alter table public.households add column deletion_requested_at timestamptz;

-- deletion_requested_at changes only through request/cancel_household_deletion (they set a
-- transaction-local flag); direct client updates of it are rejected. Service/admin roles are exempt.
create or replace function private.households_deletion_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.deletion_requested_at is distinct from old.deletion_requested_at
     and current_user in ('authenticated', 'anon')
     and coalesce(current_setting('home_money.deletion_rpc', true), '') <> 'on' then
    raise exception 'not_admin: use request_household_deletion / cancel_household_deletion';
  end if;
  return new;
end;
$$;
create trigger households_deletion_guard before update of deletion_requested_at on public.households
  for each row execute function private.households_deletion_guard();

-- Admin only; the typed name must match the household name exactly. Returns the request time
-- (data is purged 7 days later unless cancelled). Idempotent: a second request keeps the first date.
create or replace function public.request_household_deletion(p_confirm_name text)
returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
  hname text;
  req timestamptz;
begin
  if hid is null then raise exception 'not_in_household'; end if;
  if not private.is_household_admin(hid) then raise exception 'not_admin'; end if;
  select name, deletion_requested_at into hname, req from public.households where id = hid;
  if p_confirm_name is distinct from hname then raise exception 'name_mismatch'; end if;
  if req is null then
    perform set_config('home_money.deletion_rpc', 'on', true);
    update public.households set deletion_requested_at = now() where id = hid
      returning deletion_requested_at into req;
    perform set_config('home_money.deletion_rpc', 'off', true);
  end if;
  return req;
end;
$$;

create or replace function public.cancel_household_deletion()
returns void
language plpgsql
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
begin
  if hid is null then raise exception 'not_in_household'; end if;
  if not private.is_household_admin(hid) then raise exception 'not_admin'; end if;
  perform set_config('home_money.deletion_rpc', 'on', true);
  update public.households set deletion_requested_at = null where id = hid;
  perform set_config('home_money.deletion_rpc', 'off', true);
end;
$$;

revoke execute on function public.request_household_deletion(text), public.cancel_household_deletion()
  from public, anon;
grant execute on function public.request_household_deletion(text), public.cancel_household_deletion()
  to authenticated;

-- my_context: household json already carries deletion_requested_at; also exposed top-level.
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
      to_jsonb(mp) as preferences,
      h.deletion_requested_at as deletion_requested_at
    from public.members m
    join public.households h on h.id = m.household_id
    join public.household_settings hs on hs.household_id = m.household_id
    left join public.member_preferences mp on mp.member_id = m.id
    where m.user_id = (select auth.uid()) and m.is_active
    limit 1
  ) ctx;
$$;

-- Purge households whose deletion was requested more than 7 days ago. Every household table
-- references households(id) ON DELETE CASCADE (composite FKs are checked at statement end), so a
-- single delete removes all data FK-safely; auth users are untouched and can onboard again.
-- Returns the number of purged households.
create or replace function private.purge_households()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.households
  where deletion_requested_at is not null
    and deletion_requested_at < now() - interval '7 days';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function private.purge_households() from public, anon, authenticated;

select cron.schedule('purge-households', '30 21 * * *', 'select private.purge_households()');  -- 03:00 IST
