-- Cross-household isolation for the Phase 2/3 tables (same pattern as 10_isolation).
begin;
select plan(46);
select tests.make_two_households();

-- Household A fixtures (as superuser): every new table gets a row to leak.
create temp table a_ids as
  select tests.hid('House A') as hid,
         tests.wallet('House A', 'Alice', 'Bank (UPI)') as wallet,
         tests.cat('House A', 'Grocery') as cat,
         tests.cat('House A', 'Electricity') as elec,
         tests.member('House A', 'Alice') as alice,
         tests.member('House A', 'Bob') as bob;
grant select on a_ids to authenticated;

insert into public.assets (household_id, kind, name, value_minor) select hid, 'property', 'Flat', 100000 from a_ids;
insert into public.debts (household_id, kind, name, principal_minor) select hid, 'emi', 'Phone EMI', 120000 from a_ids;
insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on)
  select hid, 'EB', elec, 100000, 'bimonthly', 15, current_date + 5 from a_ids;
insert into public.wallet_balance_checks (household_id, wallet_id, checked_on, actual_minor, expected_minor, created_by)
  select hid, wallet, current_date, 100, 200, alice from a_ids;
insert into public.budgets (household_id, category_id, month, limit_minor)
  select hid, cat, date_trunc('month', current_date)::date, 500000 from a_ids;
insert into public.goals (household_id, name, target_minor) select hid, 'Goal', 100000 from a_ids;
insert into public.push_tokens (household_id, member_id, expo_token)
  select hid, alice, 'ExponentPushToken[aaaaaaaaaaaaaaaa]' from a_ids;
insert into public.notification_log (household_id, member_id, kind, for_date)
  select hid, alice, 'daily_nudge', current_date from a_ids;
insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by, debt_id)
  select hid, 'expense', 10000, current_date, wallet, cat, alice, alice, (select id from public.debts where household_id = a_ids.hid) from a_ids;
insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
  select hid, (select id from public.transactions where household_id = a_ids.hid and debt_id is not null), 9000, 1000 from a_ids;

create temp table a_more as select
  (select id from public.assets where household_id = tests.hid('House A')) as asset,
  (select id from public.debts where household_id = tests.hid('House A')) as debt,
  (select id from public.bills where household_id = tests.hid('House A')) as bill,
  (select id from public.transactions where household_id = tests.hid('House A') and debt_id is not null) as dtxn;
grant select on a_more to authenticated;

-- sanity: a valuation row was written for the asset by the trigger
select is((select count(*)::int from public.asset_valuations where household_id = tests.hid('House A')), 1, 'fixture: asset valuation recorded');

select tests.authenticate_as('carol@t.test');

-- SELECT: nothing of A is visible
select is((select count(*)::int from public.assets), 0, 'assets: no select');
select is((select count(*)::int from public.asset_valuations), 0, 'asset_valuations: no select');
select is((select count(*)::int from public.debts), 0, 'debts: no select');
select is((select count(*)::int from public.debt_payment_splits), 0, 'debt_payment_splits: no select');
select is((select count(*)::int from public.bills), 0, 'bills: no select');
select is((select count(*)::int from public.wallet_balance_checks), 0, 'wallet_balance_checks: no select');
select is((select count(*)::int from public.budgets), 0, 'budgets: no select');
select is((select count(*)::int from public.goals), 0, 'goals: no select');
select is((select count(*)::int from public.push_tokens), 0, 'push_tokens: no select');
select is((select count(*)::int from public.notification_log), 0, 'notification_log: no select');

-- INSERT into A rejected
select throws_ok($$insert into public.assets (household_id, kind, name) values ((select hid from a_ids), 'other', 'x')$$, '42501', null, 'assets: no insert');
select throws_ok($$insert into public.asset_valuations (household_id, asset_id, valued_on, value_minor) values ((select hid from a_ids), (select asset from a_more), current_date - 1, 1)$$, '42501', null, 'asset_valuations: no insert');
select throws_ok($$insert into public.debts (household_id, kind, name, principal_minor) values ((select hid from a_ids), 'emi', 'x', 100)$$, '42501', null, 'debts: no insert');
select throws_ok($$insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor) values ((select hid from a_ids), (select dtxn from a_more), 1, 1)$$, '42501', null, 'debt_payment_splits: no insert');
select throws_ok($$insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on) values ((select hid from a_ids), 'x', (select elec from a_ids), 1, 'monthly', 1, current_date)$$, '42501', null, 'bills: no insert');
select throws_ok($$insert into public.wallet_balance_checks (household_id, wallet_id, checked_on, actual_minor, expected_minor, created_by) values ((select hid from a_ids), (select wallet from a_ids), current_date, 1, 1, (select alice from a_ids))$$, '42501', null, 'wallet_balance_checks: no insert');
select throws_ok($$insert into public.budgets (household_id, category_id, month, limit_minor) values ((select hid from a_ids), (select cat from a_ids), '2030-01-01', 1)$$, '42501', null, 'budgets: no insert');
select throws_ok($$insert into public.goals (household_id, name, target_minor) values ((select hid from a_ids), 'x', 1)$$, '42501', null, 'goals: no insert');
select throws_ok($$insert into public.push_tokens (household_id, member_id, expo_token) values ((select hid from a_ids), (select alice from a_ids), 'ExponentPushToken[bbbbbbbbbbbbbbbb]')$$, '42501', null, 'push_tokens: no insert');
select throws_ok($$insert into public.notification_log (household_id, member_id, kind, for_date) values ((select hid from a_ids), (select alice from a_ids), 'bill_due', current_date)$$, '42501', null, 'notification_log: no insert');

-- UPDATE / DELETE touch 0 rows
select is(tests.affected($$update public.assets set name = 'pwned'$$), 0, 'assets: no update');
select is(tests.affected($$update public.asset_valuations set value_minor = 1$$), 0, 'asset_valuations: no update');
select is(tests.affected($$update public.debts set outstanding_minor = 0$$), 0, 'debts: no update');
select is(tests.affected($$update public.debt_payment_splits set principal_minor = 0$$), 0, 'debt_payment_splits: no update');
select is(tests.affected($$update public.bills set name = 'pwned'$$), 0, 'bills: no update');
select is(tests.affected($$update public.wallet_balance_checks set actual_minor = 0$$), 0, 'wallet_balance_checks: no update');
select is(tests.affected($$update public.budgets set limit_minor = 1$$), 0, 'budgets: no update');
select is(tests.affected($$update public.goals set name = 'pwned'$$), 0, 'goals: no update');
select is(tests.affected($$update public.push_tokens set platform = 'ios'$$), 0, 'push_tokens: no update');
select is(tests.affected($$delete from public.assets$$), 0, 'assets: no delete');
select is(tests.affected($$delete from public.debts$$), 0, 'debts: no delete');
select is(tests.affected($$delete from public.bills$$), 0, 'bills: no delete');
select is(tests.affected($$delete from public.wallet_balance_checks$$), 0, 'wallet_balance_checks: no delete');
select is(tests.affected($$delete from public.budgets$$), 0, 'budgets: no delete');
select is(tests.affected($$delete from public.goals$$), 0, 'goals: no delete');
select is(tests.affected($$delete from public.push_tokens$$), 0, 'push_tokens: no delete');

-- composite FKs keep households apart: carol cannot attach her own rows to A's debt/bill/asset
select throws_ok($$insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on, debt_id)
  values (tests.hid('House B'), 'x', tests.cat('House B', 'Electricity'), 1, 'monthly', 1, current_date, (select debt from a_more))$$,
  '23503', null, 'bills: cross-household debt reference rejected');
select throws_ok($$insert into public.debts (household_id, kind, name, principal_minor, pledged_asset_id)
  values (tests.hid('House B'), 'gold_loan', 'x', 100, (select asset from a_more))$$,
  '23503', null, 'debts: cross-household pledged asset rejected');
select throws_ok($$update public.transactions set bill_id = (select bill from a_more) where household_id = tests.hid('House B')$$,
  '23503', null, 'transactions: cross-household bill reference rejected');

-- RPCs don't leak across households either
select throws_ok($$select public.mark_bill_paid((select bill from a_more))$$, 'P0001', 'not_found: bill', 'mark_bill_paid: other household bill not found');
select throws_ok($$select public.record_debt_payment((select debt from a_more), 100, 100, 0, tests.wallet('House B', 'Carol', 'Cash'))$$, 'P0001', 'not_found: debt', 'record_debt_payment: other household debt not found');

-- push_tokens within a household: bob cannot see or touch alice's token
select tests.authenticate_as('bob@t.test');
select is((select count(*)::int from public.push_tokens), 0, 'push_tokens: members do not see each other''s tokens');
select is((select count(*)::int from public.notification_log), 0, 'notification_log: members only see their own rows');

-- anon
select tests.authenticate_as_anon();
select throws_ok($$select count(*) from public.debts$$, '42501', null, 'anon: no debts');
select throws_ok($$select * from public.upcoming_bills(7)$$, '42501', null, 'anon: no phase 2 RPC access');
select tests.clear_auth();

select * from finish();
rollback;
