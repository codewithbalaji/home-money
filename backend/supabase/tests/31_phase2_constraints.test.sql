-- Phase 2/3 constraints and triggers: gold assets + valuations, debt splits, outstanding
-- maintenance (soft delete / restore / hard delete), auto close/reopen, budgets, goals, bills,
-- push tokens, notification_log dedupe, last-admin protection, managed-member preferences.
begin;
select plan(58);
select tests.make_two_households();

create temp table ids as select
  tests.hid('House A') as hid, tests.hid('House B') as bhid,
  tests.wallet('House A', 'Alice', 'Bank (UPI)') as bank,
  tests.cat('House A', 'Home loan EMI') as emi_cat,
  tests.cat('House A', 'Electricity') as elec,
  tests.cat('House A', 'Grocery') as grocery,
  tests.cat('House B', 'Electricity') as b_elec,
  tests.member('House A', 'Alice') as alice, tests.member('House A', 'Bob') as bob;
grant select on ids to authenticated;

-- ---- assets & valuations ---------------------------------------------------------------------
update public.household_settings set gold_rate_22k_minor_per_g = 700000, gold_rate_24k_minor_per_g = 760000
  where household_id = tests.hid('House A');
select tests.authenticate_as('alice@t.test');
select throws_ok($$insert into public.assets (kind, name) values ('gold', 'Chain')$$, '23514', null, 'gold asset requires grams and purity');
select throws_ok($$insert into public.assets (kind, name, gold_grams, gold_purity) values ('gold', 'Chain', 8, 20)$$, '23514', null, 'gold purity must be 22 or 24');
select lives_ok($$insert into public.assets (kind, name, gold_grams, gold_purity) values ('gold', 'Chain', 8, 22)$$, 'gold asset accepted');
select is((select value_minor from public.assets where name = 'Chain'), 5600000::bigint, 'gold value defaults to grams x 22k rate (8 g x 7000.00)');
select is((select count(*)::int from public.asset_valuations v join public.assets a on a.id = v.asset_id where a.name = 'Chain'), 1, 'insert records a valuation');
select lives_ok($$update public.assets set value_minor = 6000000 where name = 'Chain'$$, 'value change');
select is((select v.value_minor from public.asset_valuations v join public.assets a on a.id = v.asset_id where a.name = 'Chain'), 6000000::bigint, 'same-day value change updates the valuation row (unique per asset/day)');
select lives_ok($$update public.assets set status = 'sold' where name = 'Chain'$$, 'mark sold');
select is((select v.value_minor from public.asset_valuations v join public.assets a on a.id = v.asset_id where a.name = 'Chain'), 0::bigint, 'sold asset is valued at 0');
select throws_ok($$insert into public.assets (kind, name, value_minor) values ('savings', 'x', -1)$$, '23514', null, 'asset value >= 0');

-- ---- debts: splits & outstanding maintenance --------------------------------------------------
select lives_ok($$insert into public.debts (kind, name, principal_minor, interest_rate_bps) values ('home_loan', 'Loan', 1000000, 850)$$, 'debt created');
select is((select outstanding_minor from public.debts where name = 'Loan'), 1000000::bigint, 'outstanding defaults to principal');
create temp table d as select id from public.debts where name = 'Loan';
grant select on d to authenticated;

-- a debt payment via RPC: 10000 = 9000 principal + 1000 interest
select lives_ok($$select public.record_debt_payment((select id from d), 10000, 9000, 1000, (select bank from ids), current_date, 'p1')$$, 'record_debt_payment');
select is((select outstanding_minor from public.debts where id = (select id from d)), 991000::bigint, 'outstanding drops by principal only');
create temp table p1 as select id from public.transactions where note = 'p1';
grant select on p1 to authenticated;
select is((select debt_id from public.transactions where id = (select id from p1)), (select id from d), 'payment txn is linked to the debt');

-- sum check (deferred) -- forced immediate for the test
select throws_ok($$insert into public.transactions (id, kind, amount_minor, occurred_on, wallet_id, category_id, debt_id, note)
    values ('00000000-0000-4000-8000-0000000000a1', 'expense', 10000, current_date, (select bank from ids), (select emi_cat from ids), (select id from d), 'bad');
  insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
    values ((select hid from ids), '00000000-0000-4000-8000-0000000000a1', 5000, 1000);
  set constraints all immediate$$, 'P0001', 'split_sum_mismatch', 'split must add up to the amount');
select throws_ok($$insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
    select (select hid from ids), t.id, 5000, 5000 from public.transactions t where t.kind = 'expense' and t.debt_id is null limit 1;
  set constraints all immediate$$, 'P0001', 'split_requires_debt', 'split needs a debt-linked expense');
select throws_ok($$update public.transactions set amount_minor = 12000 where id = (select id from p1); set constraints all immediate$$,
  'P0001', 'split_sum_mismatch', 'editing the amount without the split is rejected');
select throws_ok($$update public.transactions set debt_id = null where id = (select id from p1)$$, 'P0001', 'debt_change_blocked', 'cannot unlink a payment from its debt');
select throws_ok($$insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
  values ((select hid from ids), (select id from p1), -1, 10001)$$, '23514', null, 'split parts >= 0');

-- soft delete / restore
select lives_ok($$update public.transactions set deleted_at = now() where id = (select id from p1)$$, 'soft delete the payment');
select is((select outstanding_minor from public.debts where id = (select id from d)), 1000000::bigint, 'soft delete restores outstanding');
select lives_ok($$update public.transactions set deleted_at = null where id = (select id from p1)$$, 'restore the payment');
select is((select outstanding_minor from public.debts where id = (select id from d)), 991000::bigint, 'restore re-applies the principal');

-- split principal edit applies the delta (keep the sum: amount edited too)
select lives_ok($$update public.transactions set amount_minor = 12000 where id = (select id from p1);
  update public.debt_payment_splits set principal_minor = 11000 where transaction_id = (select id from p1);
  set constraints all immediate$$, 'edit amount and split together');
select is((select outstanding_minor from public.debts where id = (select id from d)), 989000::bigint, 'principal edit applies the delta');

-- over-payment of principal is rejected
select throws_ok($$select public.record_debt_payment((select id from d), 2000000, 2000000, 0, (select bank from ids))$$, 'P0001', 'principal_exceeds_outstanding', 'principal cannot exceed outstanding');
select throws_ok($$select public.record_debt_payment((select id from d), 100, 60, 50, (select bank from ids))$$, 'P0001', 'invalid_split', 'record_debt_payment: split must add up');

-- hard delete of the payment gives the principal back
select is(tests.affected($$delete from public.transactions where id = (select id from p1)$$), 1, 'hard delete payment');
select is((select outstanding_minor from public.debts where id = (select id from d)), 1000000::bigint, 'hard delete restores outstanding');
select is((select count(*)::int from public.debt_payment_splits where transaction_id = (select id from p1)), 0, 'split cascades with its transaction');

-- auto close at 0, reopen when restored
select lives_ok($$select public.record_debt_payment((select id from d), 1000000, 1000000, 0, (select bank from ids), current_date, 'payoff')$$, 'pay off the loan');
select results_eq($$select outstanding_minor, status::text from public.debts where id = (select id from d)$$, $$values (0::bigint, 'closed')$$, 'debt auto-closes at 0');
select throws_ok($$select public.record_debt_payment((select id from d), 100, 100, 0, (select bank from ids))$$, 'P0001', 'debt_closed', 'cannot pay a closed debt');
select lives_ok($$update public.transactions set deleted_at = now() where note = 'payoff'$$, 'delete the payoff payment');
select results_eq($$select outstanding_minor, status::text from public.debts where id = (select id from d)$$, $$values (1000000::bigint, 'active')$$, 'debt reopens when the balance returns');

-- debts with payments cannot be deleted (close them instead); direct split delete gives principal back
select throws_ok($$delete from public.debts where id = (select id from d)$$, '23503', null, 'debt with payments cannot be deleted');
select lives_ok($$update public.transactions set deleted_at = null where note = 'payoff'$$, 'restore payoff');
select is(tests.affected($$delete from public.debt_payment_splits where transaction_id = (select id from public.transactions where note = 'payoff')$$), 1, 'delete a split directly');
select is((select outstanding_minor from public.debts where id = (select id from d)), 1000000::bigint, 'split delete restores outstanding');

-- ---- bills / budgets / goals -------------------------------------------------------------------
select throws_ok($$insert into public.bills (name, category_id, amount_minor, frequency, due_day, next_due_on)
  values ('x', (select elec from ids), 100, 'monthly', 32, current_date)$$, '23514', null, 'bill due_day <= 31');
select throws_ok($$insert into public.bills (name, category_id, amount_minor, frequency, due_day, next_due_on, remind_days_before)
  values ('x', (select elec from ids), 100, 'monthly', 5, current_date, 31)$$, '23514', null, 'bill remind_days_before <= 30');
select throws_ok($$insert into public.bills (name, category_id, amount_minor, frequency, due_day, next_due_on)
  values ('x', (select b_elec from ids), 100, 'monthly', 5, current_date)$$, '23503', null, 'bill category from another household rejected');
select throws_ok($$insert into public.budgets (category_id, month, limit_minor) values ((select grocery from ids), '2026-03-15', 100)$$, '23514', null, 'budget month must be the 1st');
select lives_ok($$insert into public.budgets (category_id, month, limit_minor) values ((select grocery from ids), '2026-03-01', 100)$$, 'budget created');
select throws_ok($$insert into public.budgets (category_id, month, limit_minor) values ((select grocery from ids), '2026-03-01', 200)$$, '23505', null, 'one budget per category and month');
select throws_ok($$insert into public.goals (name, target_minor, status) values ('g', 100, 'done')$$, '22P02', null, 'goal status enum');
select lives_ok($$insert into public.goals (name, target_minor, status) values ('g', 100, 'achieved')$$, 'goal status achieved');

-- ---- push tokens -------------------------------------------------------------------------------
select lives_ok($$select public.register_push_token('ExponentPushToken[abcdefghij123456]', 'android')$$, 'register push token');
select is((select count(*)::int from public.push_tokens), 1, 'alice sees her token');
select tests.authenticate_as('bob@t.test');
select lives_ok($$select public.register_push_token('ExponentPushToken[abcdefghij123456]', 'ios')$$, 'a shared device re-registers the token for bob');
select results_eq($$select platform from public.push_tokens$$, $$values ('ios')$$, 'bob owns the token now');
select throws_ok($$select public.register_push_token('x', 'android')$$, '23514', null, 'token too short rejected');
select throws_ok($$select public.register_push_token('ExponentPushToken[abcdefghij123456]', 'symbian')$$, 'P0001', 'invalid_argument', 'unknown platform rejected');
select tests.authenticate_as('alice@t.test');
select is((select count(*)::int from public.push_tokens), 0, 'alice no longer sees it');
select tests.clear_auth();

-- ---- notification_log dedupe -------------------------------------------------------------------
insert into public.notification_log (household_id, member_id, kind, for_date)
  select hid, alice, 'daily_nudge', current_date from ids;
select throws_ok($$insert into public.notification_log (household_id, member_id, kind, for_date)
  select hid, alice, 'daily_nudge', current_date from ids$$, '23505', null, 'dedupe: same nudge twice (null ref_id) rejected');
select lives_ok($$insert into public.notification_log (household_id, member_id, kind, ref_id, for_date)
  select hid, alice, 'bill_due', (select id from d), current_date from ids$$, 'a different reminder is accepted');

-- ---- household delete cascades through debts/splits --------------------------------------------
select lives_ok($$delete from public.households where id = tests.hid('House A')$$, 'household delete cascades (debts, splits, bills)');

select * from finish();
rollback;
