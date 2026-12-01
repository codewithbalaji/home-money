-- Phase 2 notifications: category_usage_counts(p_member_id), member_preferences.lock_after_minutes,
-- reminder_month_totals() for the reminder engine, pg_cron + pg_net schedule.

-- ---------------------------------------------------------------------------
-- category_usage_counts: optional per-member filter (Quick Add "my most used first").
-- Old signature (date) is dropped; calls without p_member_id behave exactly as before.
-- ---------------------------------------------------------------------------
drop function public.category_usage_counts(date);
create function public.category_usage_counts(p_since date default null, p_member_id uuid default null)
returns table (category_id uuid, use_count integer)
language sql stable set search_path = ''
as $$
  select t.category_id, count(*)::int
  from public.transactions t
  where t.household_id = (select private.my_household_id())
    and t.deleted_at is null
    and t.category_id is not null
    and t.occurred_on >= coalesce(p_since, current_date - 90)
    and (p_member_id is null or t.member_id = p_member_id)
  group by t.category_id
  order by count(*) desc;
$$;
revoke execute on function public.category_usage_counts(date, uuid) from public, anon;
grant execute on function public.category_usage_counts(date, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- App lock timeout (minutes in background before the lock screen returns). 0 = immediately.
-- ---------------------------------------------------------------------------
alter table public.member_preferences
  add column lock_after_minutes smallint not null default 0 check (lock_after_minutes in (0, 1, 5));

-- ---------------------------------------------------------------------------
-- Reminder engine helper (service role only): income / expense totals for a date range.
-- Transfers and soft-deleted rows never count. Security definer because it runs without a JWT.
-- ---------------------------------------------------------------------------
create function public.reminder_month_totals(p_household_id uuid, p_from date, p_to date)
returns table (income_minor bigint, expense_minor bigint)
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(t.amount_minor) filter (where t.kind = 'income'), 0)::bigint,
         coalesce(sum(t.amount_minor) filter (where t.kind = 'expense'), 0)::bigint
  from public.transactions t
  where t.household_id = p_household_id and t.deleted_at is null
    and t.occurred_on between p_from and p_to;
$$;
revoke execute on function public.reminder_month_totals(uuid, date, date) from public, anon, authenticated;
grant execute on function public.reminder_month_totals(uuid, date, date) to service_role;

-- ---------------------------------------------------------------------------
-- Schedule: pg_cron calls the send-reminders Edge Function every 15 minutes through pg_net.
-- Safe by default: the job is registered but does nothing until Vault holds the secrets
-- `reminders_url` and `reminders_secret` (see docs/DEPLOYMENT.md, Reminders).
-- ---------------------------------------------------------------------------
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create function private.invoke_send_reminders()
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
  v_id bigint;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'reminders_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'reminders_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    return null;  -- not configured (local dev): no-op
  end if;
  select net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-reminders-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  ) into v_id;
  return v_id;
end;
$$;
revoke execute on function private.invoke_send_reminders() from public, anon, authenticated;

select cron.schedule('send-reminders', '*/15 * * * *', 'select private.invoke_send_reminders()');
