-- Phase 2 notifications: category_usage_counts(p_member_id), lock_after_minutes, reminder helpers.
begin;
select plan(12);
select tests.make_two_households();
delete from public.transactions;
create temp table ids as select
  tests.hid('House A') as hid,
  tests.wallet('House A', 'Alice', 'Bank (UPI)') as bank,
  tests.member('House A', 'Alice') as alice,
  tests.member('House A', 'Bob') as bob,
  tests.cat('House A', 'Grocery', 'expense') as grocery,
  tests.cat('House A', 'Electricity', 'expense') as elec;
grant select on ids to authenticated;

insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
select hid, 'expense', 100, current_date - 1, bank, c, m, m
from ids, (values ('g', 1), ('g', 2), ('e', 3)) v(k, n),
     lateral (select case when k = 'g' then grocery else elec end as c,
                     case when n = 3 then bob else alice end as m) x;
insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
select hid, 'expense', 100, current_date - 200, bank, grocery, alice, alice from ids;

select tests.authenticate_as('alice@t.test');
select is((select use_count from public.category_usage_counts() where category_id = (select grocery from ids)), 2,
  'usage counts: all members, default window excludes old rows');
select is((select use_count from public.category_usage_counts() where category_id = (select elec from ids)), 1,
  'usage counts: other member counted without the filter');
select is((select use_count from public.category_usage_counts(p_member_id => (select alice from ids)) where category_id = (select grocery from ids)), 2,
  'usage counts: member filter keeps own rows');
select is((select count(*)::int from public.category_usage_counts(p_member_id => (select alice from ids)) where category_id = (select elec from ids)), 0,
  'usage counts: member filter excludes other members');
select is((select use_count from public.category_usage_counts(current_date - 365) where category_id = (select grocery from ids)), 3,
  'usage counts: positional p_since still works');
select is((select count(*)::int from public.category_usage_counts(p_member_id => (select bob from ids)) where category_id = (select grocery from ids)), 0,
  'usage counts: filter by another member');
select tests.clear_auth();

select is((select lock_after_minutes from public.member_preferences where member_id = (select alice from ids)), 0::smallint,
  'lock_after_minutes defaults to 0 (immediately)');
select throws_ok($$update public.member_preferences set lock_after_minutes = 3$$, '23514', null, 'lock_after_minutes only 0/1/5');

select tests.authenticate_as('alice@t.test');
select throws_ok($$select * from public.reminder_month_totals(tests.hid('House A'), current_date - 30, current_date)$$,
  '42501', null, 'reminder_month_totals is not callable by authenticated');
select tests.clear_auth();
select results_eq($$select income_minor, expense_minor from public.reminder_month_totals(tests.hid('House A'), current_date - 5, current_date)$$,
  $$values (0::bigint, 300::bigint)$$, 'reminder_month_totals sums expenses in range (postgres)');
select ok(exists (select 1 from cron.job where jobname = 'send-reminders' and schedule = '*/15 * * * *'), 'cron job registered');
select is(private.invoke_send_reminders(), null::bigint, 'invoke_send_reminders is a no-op without vault secrets');
select * from finish();
rollback;
