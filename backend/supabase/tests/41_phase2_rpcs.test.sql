-- Phase 2/3 RPC correctness on small fixtures (minor units). Dates are fixed unless a test is
-- about "today" (household timezone Asia/Kolkata).
begin;
select plan(110);
select tests.make_two_households();
delete from public.transactions;
create temp table ids as select
  tests.hid('House A') as hid,
  tests.wallet('House A', 'Alice', 'Bank (UPI)') as bank,
  tests.wallet('House A', 'Alice', 'Cash') as cash,
  tests.wallet('House A', 'Bob', 'Bank (UPI)') as bob_bank,
  tests.wallet('House B', 'Carol', 'Bank (UPI)') as c_bank;
grant select on ids to authenticated;
update public.wallets set opening_balance_minor = 1000000 where id = (select bank from ids);

create function pg_temp.t(p_kind public.txn_kind, p_amt bigint, p_on date, p_member text, p_wallet text,
                          p_cat text default null, p_to_member text default null, p_to_wallet text default null,
                          p_deleted boolean default false) returns void language sql as $$
  insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, to_wallet_id,
                                   category_id, member_id, created_by, deleted_at)
  values (tests.hid('House A'), p_kind, p_amt, p_on, tests.wallet('House A', p_member, p_wallet),
          case when p_to_member is null then null else tests.wallet('House A', p_to_member, p_to_wallet) end,
          case when p_cat is null then null
               else tests.cat('House A', p_cat, (case when p_kind = 'income' then 'income' else 'expense' end)::public.category_kind) end,
          tests.member('House A', p_member), tests.member('House A', p_member),
          case when p_deleted then now() end);
$$;
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

select pg_temp.t('income',   5000000, '2026-01-05', 'Alice', 'Bank (UPI)', 'Salary');
select pg_temp.t('expense',   200000, '2026-01-10', 'Alice', 'Bank (UPI)', 'Grocery');
select pg_temp.t('expense',   150000, '2026-01-12', 'Alice', 'Bank (UPI)', 'Electricity');
select pg_temp.t('transfer',  300000, '2026-01-15', 'Alice', 'Bank (UPI)', null, 'Alice', 'Cash');
select pg_temp.t('expense',    70000, '2026-01-16', 'Alice', 'Bank (UPI)', 'Grocery', p_deleted => true);
select pg_temp.t('expense',   100000, '2026-02-03', 'Bob',   'Bank (UPI)', 'Grocery');
select pg_temp.t('income',    900000, '2026-02-04', 'Alice', 'Bank (UPI)', 'Rent');
select pg_temp.t('expense',    50000, '2026-02-10', 'Alice', 'Cash',       'Food outside');
select pg_temp.t('income',    900000, '2026-03-04', 'Alice', 'Bank (UPI)', 'Rent');
select pg_temp.t('income',   3000000, '2026-03-05', 'Alice', 'Bank (UPI)', 'Salary');
select pg_temp.t('income',    400000, '2026-03-06', 'Alice', 'Bank (UPI)', 'Salary', p_deleted => true);
create temp table base_txn as select id from public.transactions;

-- =============================================================================================
-- mark_bill_paid
-- =============================================================================================
insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on, default_wallet_id)
select hid, v.name, tests.cat('House A', 'Electricity'), v.amt, v.freq::public.bill_frequency, v.due, v.nxt::date, bank
from ids, (values
  ('bi31',  200000, 'bimonthly', 31, '2026-12-31'),
  ('mo31',  100000, 'monthly',   31, '2027-01-31'),
  ('yr29',  500000, 'yearly',    29, '2028-02-29'),
  ('qt30',  300000, 'quarterly', 30, '2026-11-30'),
  ('once',   90000, 'once',      10, '2026-12-10'),
  ('mo15',   10000, 'monthly',   15, '2026-12-15')
) v(name, amt, freq, due, nxt);
create temp table bills as select name, id from public.bills;
grant select on bills to authenticated;

select tests.authenticate_as('alice@t.test');
select results_eq($$select next_due_on::text, is_active from public.mark_bill_paid((select id from bills where name = 'bi31'), p_occurred_on => '2026-12-30')$$,
  $$values ('2027-02-28', true)$$, 'bimonthly due on the 31st: Dec 31 -> Feb 28 (clamped)');
select results_eq($$select next_due_on::text from public.mark_bill_paid((select id from bills where name = 'bi31'))$$,
  $$values ('2027-04-30')$$, 'bimonthly: Feb 28 -> Apr 30 (due day restored, clamped to 30)');
select results_eq($$select next_due_on::text from public.mark_bill_paid((select id from bills where name = 'mo31'))$$,
  $$values ('2027-02-28')$$, 'monthly 31st: Jan 31 -> Feb 28');
select results_eq($$select next_due_on::text from public.mark_bill_paid((select id from bills where name = 'mo31'))$$,
  $$values ('2027-03-31')$$, 'monthly 31st: Feb 28 -> Mar 31 (recovers)');
select results_eq($$select next_due_on::text from public.mark_bill_paid((select id from bills where name = 'yr29'))$$,
  $$values ('2029-02-28')$$, 'yearly Feb 29 -> Feb 28 next year');
select results_eq($$select next_due_on::text from public.mark_bill_paid((select id from bills where name = 'qt30'))$$,
  $$values ('2027-02-28')$$, 'quarterly 30th: Nov 30 -> Feb 28');
select results_eq($$select next_due_on::text, is_active from public.mark_bill_paid((select id from bills where name = 'once'))$$,
  $$values ('2026-12-10', false)$$, 'once: deactivated, date unchanged');
select throws_ok($$select public.mark_bill_paid((select id from bills where name = 'once'))$$, 'P0001', 'bill_inactive', 'inactive bill cannot be paid');
select throws_ok($$select public.mark_bill_paid('00000000-0000-4000-8000-000000000999')$$, 'P0001', 'not_found: bill', 'unknown bill');

-- the transaction it created
select results_eq($$select t.kind::text, t.amount_minor, t.occurred_on::text, t.wallet_id = (select bank from ids), t.category_id = tests.cat('House A', 'Electricity'), t.bill_id = (select id from bills where name = 'bi31') from public.transactions t
  where t.bill_id = (select id from bills where name = 'bi31') order by t.occurred_on desc limit 1$$,
  $$values ('expense', 200000::bigint, '2026-12-30', true, true, true)$$, 'mark_bill_paid creates a bill-linked expense (amount/wallet/category from the bill)');
select results_eq($$select amount_minor, note from public.transactions where bill_id = (select id from bills where name = 'mo15')$$, $$select 0::bigint, ''::text where false$$, 'no transaction before paying');
select lives_ok($$select public.mark_bill_paid((select id from bills where name = 'mo15'), 12345, (select cash from ids), '2026-12-16', 'EB variable')$$, 'override amount, wallet, date, note');
select results_eq($$select amount_minor, wallet_id = (select cash from ids), occurred_on::text, note from public.transactions where bill_id = (select id from bills where name = 'mo15')$$,
  $$values (12345::bigint, true, '2026-12-16', 'EB variable')$$, 'overrides applied');
select is((select next_due_on::text from public.bills where name = 'mo15'), '2027-01-15', 'next_due_on advanced from the due date, not the payment date');
select throws_ok($$select public.mark_bill_paid((select id from bills where name = 'mo15'), 0)$$, 'P0001', 'invalid_argument: amount', 'amount must be positive');
select tests.clear_auth();
select tests.authenticate_as('carol@t.test');
select throws_ok($$select public.mark_bill_paid((select id from bills where name = 'mo15'))$$, 'P0001', 'not_found: bill', 'other household cannot pay the bill');
select tests.clear_auth();

-- debt-linked bills: interest = round(outstanding x rate / 12), rest principal
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps, emi_minor, start_on)
select hid, 'home_loan', 'Loan12', 1200000, 1200, 50000, '2026-01-01' from ids;
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps, start_on)
select hid, 'emi', 'Tiny', 60, 1000, '2026-01-01' from ids;
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps, start_on)
select hid, 'friend', 'Short', 30000, 0, '2026-01-01' from ids;
insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on, default_wallet_id, debt_id)
select hid, v.n, tests.cat('House A', 'Home loan EMI'), v.amt, 'monthly', 5, '2026-12-05', bank, (select id from public.debts where name = v.d)
from ids, (values ('emiL', 50000, 'Loan12'), ('emiL2', 50000, 'Loan12'), ('emiT', 60, 'Tiny'), ('emiS', 50000, 'Short')) v(n, amt, d);
create temp table ebills as select name, id from public.bills where name like 'emi%';
grant select on ebills to authenticated;

select tests.authenticate_as('alice@t.test');
select lives_ok($$select public.mark_bill_paid((select id from ebills where name = 'emiL'), p_occurred_on => '2026-12-05')$$, 'pay an EMI bill');
select results_eq($$select s.interest_minor, s.principal_minor from public.debt_payment_splits s join public.transactions t on t.id = s.transaction_id where t.bill_id = (select id from ebills where name = 'emiL')$$,
  $$values (12000::bigint, 38000::bigint)$$, 'split: interest = 1,200,000 x 12% / 12 = 12,000; principal = 38,000');
select is((select outstanding_minor from public.debts where name = 'Loan12'), 1162000::bigint, 'outstanding reduced by the principal part');
select is((select debt_id from public.transactions where bill_id = (select id from ebills where name = 'emiL')), (select id from public.debts where name = 'Loan12'), 'transaction carries debt_id');
select lives_ok($$select public.mark_bill_paid((select id from ebills where name = 'emiL2'), p_occurred_on => '2026-12-06', p_interest_minor => 20000)$$, 'explicit interest');
select results_eq($$select s.interest_minor, s.principal_minor from public.debt_payment_splits s join public.transactions t on t.id = s.transaction_id where t.bill_id = (select id from ebills where name = 'emiL2')$$,
  $$values (20000::bigint, 30000::bigint)$$, 'explicit split: principal is the remainder');
select throws_ok($$select public.mark_bill_paid((select id from ebills where name = 'emiL'), p_principal_minor => 1, p_interest_minor => 1)$$, 'P0001', 'invalid_split', 'explicit split must add up');
select lives_ok($$select public.mark_bill_paid((select id from ebills where name = 'emiT'))$$, 'tiny loan: half rounds away from zero');
select results_eq($$select s.interest_minor, s.principal_minor from public.debt_payment_splits s join public.transactions t on t.id = s.transaction_id where t.bill_id = (select id from ebills where name = 'emiT')$$,
  $$values (1::bigint, 59::bigint)$$, '60 x 10% / 12 = 0.5 -> 1 (matches finance/rounding roundDiv)');
select lives_ok($$select public.mark_bill_paid((select id from ebills where name = 'emiS'))$$, 'overpaying the last bit');
select results_eq($$select s.interest_minor, s.principal_minor from public.debt_payment_splits s join public.transactions t on t.id = s.transaction_id where t.bill_id = (select id from ebills where name = 'emiS')$$,
  $$values (20000::bigint, 30000::bigint)$$, 'excess over outstanding counts as interest');
select results_eq($$select outstanding_minor, status::text from public.debts where name = 'Short'$$, $$values (0::bigint, 'closed')$$, 'paid-off debt closes');
select tests.clear_auth();

-- =============================================================================================
-- record_balance_check / adjust_balance_check / balance_check_gaps
-- =============================================================================================
select tests.authenticate_as('alice@t.test');
select results_eq($$select expected_minor, actual_minor, gap_minor from public.record_balance_check((select bank from ids), '2026-01-31', 5300000)$$,
  $$values (5350000::bigint, 5300000::bigint, 50000::bigint)$$, 'record_balance_check snapshots expected (wallet_balances) and gap = expected - actual');
create temp table chk as select id from public.wallet_balance_checks where checked_on = '2026-01-31';
grant select on chk to authenticated;
select throws_ok($$select public.record_balance_check((select c_bank from ids), '2026-01-31', 100)$$, 'P0001', 'not_found: wallet', 'balance check on another household wallet');
select throws_ok($$select public.record_balance_check((select bank from ids), '2026-01-31', -1)$$, 'P0001', 'invalid_argument', 'actual must be >= 0');

select lives_ok($$select public.adjust_balance_check((select id from chk limit 1))$$, 'adjust_balance_check');
select results_eq($$select t.kind::text, t.amount_minor, t.occurred_on::text, c.name, t.note from public.transactions t join public.categories c on c.id = t.category_id where t.note = 'Balance check adjustment'$$,
  $$values ('expense', 50000::bigint, '2026-01-31', 'Unlogged spend', 'Balance check adjustment')$$, 'books the gap as an Unlogged spend expense at the check date');
select results_eq($$select resolution::text, adjustment_transaction_id is not null from public.wallet_balance_checks where id = (select id from chk limit 1)$$,
  $$values ('adjusted', true)$$, 'check marked adjusted and linked');
select is((select balance_minor from public.wallet_balances('2026-01-31') where wallet_id = (select bank from ids)), 5300000::bigint, 'after adjusting, the wallet balance equals the actual');
select throws_ok($$select public.adjust_balance_check((select id from chk limit 1))$$, 'P0001', 'already_adjusted', 'cannot adjust twice');

select results_eq($$select expected_minor, gap_minor from public.record_balance_check((select cash from ids), '2026-02-28', 260000)$$,
  $$values (250000::bigint, -10000::bigint)$$, 'more money than logged gives a negative gap');
select throws_ok($$select public.adjust_balance_check((select check_id from public.balance_check_gaps('2026-02-28', '2026-02-28')))$$, 'P0001', 'no_gap', 'nothing to adjust without a positive gap');
select results_eq($$select checked_on::text, wallet_name, gap_minor, resolution::text from public.balance_check_gaps('2026-01-01', '2026-02-28')$$,
  $$values ('2026-02-28', 'Cash', -10000::bigint, 'none'), ('2026-01-31', 'Bank (UPI)', 50000::bigint, 'adjusted')$$, 'balance_check_gaps lists checks newest first');
select is((select count(*)::int from public.balance_check_gaps('2026-01-01', '2026-02-28', array[(select bank from ids)])), 1, 'balance_check_gaps wallet filter');
select is((select count(*)::int from public.balance_check_gaps('2026-01-01', '2026-02-28', null, array[tests.member('House A', 'Bob')])), 0, 'balance_check_gaps member (wallet owner) filter');
select is((select count(*)::int from public.balance_check_gaps('2026-02-01', '2026-02-28')), 1, 'balance_check_gaps date range');
select is((select expense_minor from public.period_summary('2026-01-31', '2026-01-31')), 50000::bigint, 'the adjustment shows up as spending in reports');
select tests.clear_auth();
delete from public.transactions where id not in (select id from base_txn);  -- drop the adjustment

-- =============================================================================================
-- upcoming_bills
-- =============================================================================================
delete from public.bills;
insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on, is_active)
select hid, v.n, tests.cat('House A', 'Electricity'), 100, 'monthly', 5, pg_temp.today() + v.d, v.act
from ids, (values ('soon', 2, true), ('overdue', -3, true), ('later', 10, true), ('inactive', 1, false), ('edge', 7, true)) v(n, d, act);
insert into public.debts (household_id, kind, name, principal_minor, start_on, due_on, auction_on)
select hid, 'gold_loan', 'GoldA', 100000, '2026-01-01', pg_temp.today() + 5, pg_temp.today() + 20 from ids;
insert into public.debts (household_id, kind, name, principal_minor, start_on, auction_on, status, outstanding_minor)
select hid, 'gold_loan', 'GoldClosed', 100000, '2026-01-01', pg_temp.today() + 3, 'closed', 0 from ids;
select tests.authenticate_as('alice@t.test');
select results_eq($$select item_kind, name, days_left from public.upcoming_bills(7)$$,
  $$values ('bill', 'overdue', -3), ('bill', 'soon', 2), ('debt_due', 'GoldA', 5), ('bill', 'edge', 7)$$,
  'upcoming_bills(7): overdue bill, due-soon bill, debt due date, boundary day; no inactive/closed/later');
select results_eq($$select item_kind, name from public.upcoming_bills(30) where item_kind <> 'bill'$$,
  $$values ('debt_due', 'GoldA'), ('auction', 'GoldA')$$, 'upcoming_bills(30) adds the auction date (closed debts excluded)');
select is((select count(*)::int from public.upcoming_bills(0)), 1, 'upcoming_bills(0): only overdue/today');
select tests.authenticate_as('carol@t.test');
select is((select count(*)::int from public.upcoming_bills(365)), 0, 'upcoming_bills is household scoped');
select tests.clear_auth();
delete from public.bills;

-- =============================================================================================
-- debt_progress / debt_outstanding_series / net_worth_series
-- =============================================================================================
delete from public.transactions where id not in (select id from base_txn);
delete from public.debts;
insert into public.assets (household_id, kind, name, value_minor, valued_on)
select hid, 'property', 'Flat', 4500000, '2026-01-01' from ids;
update public.assets set value_minor = 4800000, valued_on = '2026-03-10' where name = 'Flat';
insert into public.assets (household_id, kind, name, value_minor, valued_on, gold_grams, gold_purity)
select hid, 'gold', 'Gold', 1000000, '2026-02-15', 8, 22 from ids;
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps, emi_minor, start_on)
select hid, 'home_loan', 'Home', 1000000, 1200, 100000, '2026-01-15' from ids;
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps, emi_minor, start_on)
select hid, 'emi', 'Phone', 120000, 0, 10000, '2026-01-01' from ids;
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps, emi_minor, start_on)
select hid, 'personal_loan', 'Stuck', 1000000, 1200, 10000, '2026-01-01' from ids;

select tests.authenticate_as('alice@t.test');
select lives_ok($$select public.record_debt_payment((select id from public.debts where name = 'Home'), 110000, 100000, 10000, (select bank from ids), '2026-02-10')$$, 'Feb payment');
select lives_ok($$select public.record_debt_payment((select id from public.debts where name = 'Home'), 205000, 200000, 5000, (select bank from ids), '2026-04-05')$$, 'Apr payment');
select lives_ok($$select public.record_debt_payment((select id from public.debts where name = 'Home'), 50000, 40000, 10000, (select bank from ids), '2026-05-05', 'to delete')$$, 'May payment (deleted below)');
update public.transactions set deleted_at = now() where note = 'to delete';
-- interest-only payments: one in the current FY (today) and one before it (> 1 year ago)
select lives_ok($$select public.record_debt_payment((select id from public.debts where name = 'Stuck'), 10000, 0, 10000, (select bank from ids), pg_temp.today())$$, 'interest payment today');
select lives_ok($$select public.record_debt_payment((select id from public.debts where name = 'Stuck'), 2000, 0, 2000, (select bank from ids), pg_temp.today() - 400)$$, 'interest payment 400 days ago');

select results_eq($$select outstanding_minor, paid_minor, paid_pct, interest_paid_total_minor
  from public.debt_progress() where name = 'Home'$$,
  $$values (700000::bigint, 300000::bigint, 30.0::numeric, 15000::bigint)$$,
  'debt_progress: outstanding, paid, %, interest total (soft-deleted payment excluded)');
select results_eq($$select interest_paid_total_minor, interest_paid_fy_minor from public.debt_progress() where name = 'Stuck'$$,
  $$values (12000::bigint, 10000::bigint)$$, 'debt_progress: interest paid in the current FY excludes earlier years');
select is((select remaining_months from public.debt_progress() where name = 'Home'), 8, 'remaining months from EMI + rate: 700,000 at 1%/mo, EMI 100,000 = 8');
select is((select est_payoff_on from public.debt_progress() where name = 'Home'), (pg_temp.today() + make_interval(months => 8))::date, 'est_payoff_on = today + remaining months');
select is((select remaining_months from public.debt_progress() where name = 'Phone'), 12, 'zero-rate debt: outstanding / EMI');
select is((select remaining_months from public.debt_progress() where name = 'Stuck'), null, 'EMI not covering the interest -> no estimate');
select results_eq($$select name, status::text from public.debt_progress() order by name$$, $$values ('Home', 'active'), ('Phone', 'active'), ('Stuck', 'active')$$, 'debt_progress lists every debt');

-- series: as-of month end. Today's payments are after Jan-May.
select results_eq($$select month::text, outstanding_minor from public.debt_outstanding_series('2025-12-01', '2026-05-31') where debt_name = 'Home'$$,
  $$values ('2026-01-01', 1000000::bigint), ('2026-02-01', 900000::bigint), ('2026-03-01', 900000::bigint),
           ('2026-04-01', 700000::bigint), ('2026-05-01', 700000::bigint)$$,
  'debt_outstanding_series: as of each month end; months before start_on omitted; deleted payment ignored');
select is((select count(*)::int from public.debt_outstanding_series('2026-01-01', '2026-01-31')), 3, 'debt_outstanding_series: one row per debt started by then');

-- net worth: Jan: flat 4.5M, debts Home 1M + Phone 120k + Stuck 1M
select results_eq($$select month::text, property_minor, gold_minor, savings_minor, assets_minor, debts_minor, net_minor from public.net_worth_series('2026-01-01', '2026-04-30')$$,
  $$values ('2026-01-01', 4500000::bigint, 0::bigint, 0::bigint, 4500000::bigint, 2120000::bigint, 2380000::bigint),
           ('2026-02-01', 4500000::bigint, 1000000::bigint, 0::bigint, 5500000::bigint, 2020000::bigint, 3480000::bigint),
           ('2026-03-01', 4800000::bigint, 1000000::bigint, 0::bigint, 5800000::bigint, 2020000::bigint, 3780000::bigint),
           ('2026-04-01', 4800000::bigint, 1000000::bigint, 0::bigint, 5800000::bigint, 1820000::bigint, 3980000::bigint)$$,
  'net_worth_series: valuation as of month end (none yet = 0), debts as of month end');
select tests.clear_auth();
update public.assets set status = 'sold' where name = 'Gold';
select tests.authenticate_as('alice@t.test');
select is((select gold_minor from public.net_worth_series('2026-12-01', '2026-12-31')), 0::bigint, 'sold assets are worth 0 from the sale date');
select tests.authenticate_as('carol@t.test');
select is((select assets_minor + debts_minor from public.net_worth_series('2026-01-01', '2026-01-31')), 0::bigint, 'net_worth_series is household scoped');
select tests.clear_auth();

-- =============================================================================================
-- update_gold_rate
-- =============================================================================================
delete from public.assets;
insert into public.assets (household_id, kind, name, gold_grams, gold_purity) select hid, 'gold', 'G22', 8, 22 from ids;
insert into public.assets (household_id, kind, name, gold_grams, gold_purity) select hid, 'gold', 'G24', 8, 24 from ids;
insert into public.assets (household_id, kind, name, gold_grams, gold_purity, status) select hid, 'gold', 'Gsold', 8, 22, 'sold' from ids;
insert into public.assets (household_id, kind, name, value_minor) select hid, 'savings', 'Cash FD', 100 from ids;
select tests.authenticate_as('bob@t.test');
select throws_ok($$select public.update_gold_rate(700000, 760000)$$, 'P0001', 'not_admin', 'update_gold_rate is admin only');
select tests.authenticate_as('alice@t.test');
select throws_ok($$select public.update_gold_rate(null, null)$$, 'P0001', 'invalid_argument', 'update_gold_rate needs a rate');
select is(public.update_gold_rate(700000, 760000), 2, 'revalues the 2 live gold assets (not sold, not savings)');
select results_eq($$select name, value_minor from public.assets where kind = 'gold' and status <> 'sold' order by name$$,
  $$values ('G22', 5600000::bigint), ('G24', 6080000::bigint)$$, 'value = grams x rate for the purity');
select results_eq($$select gold_rate_22k_minor_per_g, gold_rate_24k_minor_per_g, gold_rate_updated_on = pg_temp.today() from public.household_settings$$,
  $$values (700000::bigint, 760000::bigint, true)$$, 'rates and updated-on stored');
select is((select count(*)::int from public.asset_valuations v join public.assets a on a.id = v.asset_id where a.kind = 'gold' and a.status <> 'sold' and v.valued_on = pg_temp.today()), 2, 'today valuations written for the revalued assets');
select is(public.update_gold_rate(710000, null), 2, 'null keeps the other rate');
select results_eq($$select gold_rate_22k_minor_per_g, gold_rate_24k_minor_per_g from public.household_settings$$, $$values (710000::bigint, 760000::bigint)$$, 'untouched rate kept');
select is((select v.value_minor from public.asset_valuations v join public.assets a on a.id = v.asset_id where a.name = 'G22' and v.valued_on = pg_temp.today()), 5680000::bigint, 'same-day revaluation replaces the valuation row');
select tests.clear_auth();

-- =============================================================================================
-- goal_progress
-- =============================================================================================
delete from public.transactions where id not in (select id from base_txn);
delete from public.debts;
insert into public.debts (household_id, kind, name, principal_minor, start_on) select hid, 'personal_loan', 'GoalDebt', 1000000, '2026-01-01' from ids;
update public.debts set outstanding_minor = 600000 where name = 'GoalDebt';
insert into public.goals (household_id, name, target_minor, saved_minor, target_on)
select hid, 'Trip', 1000000, 250000, pg_temp.today() + 90 from ids;
insert into public.goals (household_id, name, target_minor, debt_id)
select hid, 'Clear it', 1000000, (select id from public.debts where name = 'GoalDebt') from ids;
insert into public.goals (household_id, name, target_minor, saved_minor, status)
select hid, 'Done', 100000, 100000, 'achieved' from ids;
select tests.authenticate_as('alice@t.test');
select results_eq($$select name, saved_minor, remaining_minor, pct, days_left, monthly_needed_minor, is_reached from public.goal_progress() order by name$$,
  $$values ('Clear it', 400000::bigint, 600000::bigint, 40.0::numeric, null::int, null::bigint, false),
           ('Done', 100000::bigint, 0::bigint, 100.0::numeric, null::int, null::bigint, true),
           ('Trip', 250000::bigint, 750000::bigint, 25.0::numeric, 90, 250000::bigint, false)$$,
  'goal_progress: debt-linked goals use paid principal; monthly needed = remaining / months left');
select is((select name from public.goal_progress() limit 1), 'Trip', 'active goals first, soonest target first');
select tests.clear_auth();

-- =============================================================================================
-- report RPCs: income_by_source, member_category_matrix, pivot_year, budget_vs_actual
-- =============================================================================================
delete from public.transactions where id not in (select id from base_txn);
select tests.authenticate_as('alice@t.test');
select results_eq($$select month::text, category_name, amount_minor, txn_count, avg_monthly_minor, min_monthly_minor, max_monthly_minor
  from public.income_by_source('2026-01-01', '2026-03-31') order by month, category_name$$,
  $$values ('2026-01-01', 'Rent', 0::bigint, 0, 600000::bigint, 0::bigint, 900000::bigint),
           ('2026-01-01', 'Salary', 5000000::bigint, 1, 2666667::bigint, 0::bigint, 5000000::bigint),
           ('2026-02-01', 'Rent', 900000::bigint, 1, 600000::bigint, 0::bigint, 900000::bigint),
           ('2026-02-01', 'Salary', 0::bigint, 0, 2666667::bigint, 0::bigint, 5000000::bigint),
           ('2026-03-01', 'Rent', 900000::bigint, 1, 600000::bigint, 0::bigint, 900000::bigint),
           ('2026-03-01', 'Salary', 3000000::bigint, 1, 2666667::bigint, 0::bigint, 5000000::bigint)$$,
  'income_by_source: zero months filled; avg/min/max over all months; deleted income excluded');
select is((select count(*)::int from public.income_by_source('2026-01-01', '2026-03-31', null, array[tests.member('House A', 'Bob')])), 0, 'income_by_source member filter');

select results_eq($$select display_name, category_name, kind::text, amount_minor, txn_count from public.member_category_matrix('2026-01-01', '2026-02-28') order by display_name, kind, category_name$$,
  $$values ('Alice', 'Electricity', 'expense', 150000::bigint, 1), ('Alice', 'Food outside', 'expense', 50000::bigint, 1),
           ('Alice', 'Grocery', 'expense', 200000::bigint, 1), ('Alice', 'Rent', 'income', 900000::bigint, 1),
           ('Alice', 'Salary', 'income', 5000000::bigint, 1), ('Bob', 'Grocery', 'expense', 100000::bigint, 1)$$,
  'member_category_matrix: transfers and deleted rows excluded');

-- pivot_year: FY 2025-04-01 .. 2026-03-31 (finished: avg over 12). Jan = month 10, Feb = 11, Mar = 12
select results_eq($$select category_name, month_totals, total_minor, avg_minor from public.pivot_year('2025-04-01') where kind = 'expense' and category_name = 'Grocery'$$,
  $$values ('Grocery', array[0,0,0,0,0,0,0,0,0,200000,100000,0]::bigint[], 300000::bigint, 25000::bigint)$$,
  'pivot_year: 12 month array, total, average');
select results_eq($$select category_name, total_minor from public.pivot_year('2025-04-01') where kind = 'income' order by total_minor desc$$,
  $$values ('Salary', 8000000::bigint), ('Rent', 1800000::bigint)$$, 'pivot_year income rows');
select is((select count(*)::int from public.pivot_year('2030-04-01')), 0, 'pivot_year: empty FY');
select is((select count(*)::int from public.pivot_year('2025-04-15')), (select count(*)::int from public.pivot_year('2025-04-01')), 'pivot_year truncates to the month');

select tests.clear_auth();
insert into public.budgets (household_id, category_id, month, limit_minor)
select hid, tests.cat('House A', v.c), v.m::date, v.lim from ids, (values
  ('Grocery', '2026-01-01', 500000), ('Electricity', '2026-01-01', 100000), ('Food outside', '2026-02-01', 100000)) v(c, m, lim);
select tests.authenticate_as('alice@t.test');
select results_eq($$select category_name, limit_minor, actual_minor, remaining_minor, pct_used from public.budget_vs_actual('2026-01-01', '2026-01-31')$$,
  $$values ('Electricity', 100000::bigint, 150000::bigint, -50000::bigint, 150.0::numeric),
           ('Grocery', 500000::bigint, 200000::bigint, 300000::bigint, 40.0::numeric)$$,
  'budget_vs_actual: over-budget first; deleted expenses excluded');
select results_eq($$select category_name, limit_minor, actual_minor from public.budget_vs_actual('2026-01-01', '2026-02-28') order by category_name$$,
  $$values ('Electricity', 100000::bigint, 150000::bigint), ('Food outside', 100000::bigint, 50000::bigint), ('Grocery', 500000::bigint, 300000::bigint)$$,
  'budget_vs_actual: several months sum limits; actuals over the whole range');
select is((select count(*)::int from public.budget_vs_actual('2026-02-01', '2026-02-28')), 1, 'budget_vs_actual: only budgets of months in range');
select tests.clear_auth();
-- transfers are never budgeted spend: budget a category and verify a transfer cannot add to it
select pg_temp.t('transfer', 999999, '2026-02-12', 'Alice', 'Bank (UPI)', null, 'Alice', 'Cash');
select tests.authenticate_as('alice@t.test');
select is((select actual_minor from public.budget_vs_actual('2026-02-01', '2026-02-28')), 50000::bigint, 'transfers excluded from actuals');
-- cycle_start_day 5: budget month Jan "starts" on Jan 5
update public.households set cycle_start_day = 5 where id = (select hid from ids);
select is((select count(*)::int from public.budget_vs_actual('2026-01-01', '2026-01-04')), 0, 'budget_vs_actual honors cycle_start_day (cycle starting Jan 5 not in range)');
select is((select count(*)::int from public.budget_vs_actual('2026-01-05', '2026-02-04')), 2, 'budget_vs_actual: range from the cycle start includes that month''s budgets');
select tests.clear_auth();

-- =============================================================================================
-- cashflow_series with cycle_start_day
-- =============================================================================================
delete from public.transactions;
select pg_temp.t('expense', 10000, '2026-01-04', 'Alice', 'Bank (UPI)', 'Grocery');
select pg_temp.t('expense', 20000, '2026-01-05', 'Alice', 'Bank (UPI)', 'Grocery');
select pg_temp.t('expense', 30000, '2026-02-04', 'Alice', 'Bank (UPI)', 'Grocery');
select pg_temp.t('income', 500000, '2026-02-05', 'Alice', 'Bank (UPI)', 'Salary');
select tests.authenticate_as('alice@t.test');
select results_eq($$select month::text, expense_minor, income_minor from public.cashflow_series('2025-12-05', '2026-03-04', null, null, 5)$$,
  $$values ('2025-12-01', 10000::bigint, 0::bigint), ('2026-01-01', 50000::bigint, 0::bigint), ('2026-02-01', 0::bigint, 500000::bigint)$$,
  'cashflow_series(cycle 5): Jan 4 belongs to the Dec cycle; cycles labelled by start month');
select results_eq($$select month::text, expense_minor from public.cashflow_series('2025-12-05', '2026-03-04')$$,
  $$values ('2025-12-01', 10000::bigint), ('2026-01-01', 50000::bigint), ('2026-02-01', 0::bigint)$$,
  'cashflow_series default param uses the household cycle_start_day (5)');
select results_eq($$select month::text, expense_minor from public.cashflow_series('2026-01-01', '2026-02-28', null, null, 1)$$,
  $$values ('2026-01-01', 30000::bigint), ('2026-02-01', 30000::bigint)$$, 'cashflow_series(cycle 1) = calendar months');
select tests.clear_auth();

-- =============================================================================================
-- export_household
-- =============================================================================================
select tests.create_user('frank@t.test');
select tests.authenticate_as('alice@t.test');
select results_eq($$select jsonb_array_length(public.export_household() -> 'transactions'), (select count(*)::int from public.transactions)$$,
  $$select 4, 4$$, 'export_household includes every transaction') ;
select is((select public.export_household() #>> '{household,name}'), 'House A', 'export: household');
select ok((select public.export_household() ?& array['settings', 'members', 'member_preferences', 'wallets', 'categories', 'transactions', 'debts', 'debt_payment_splits', 'bills', 'assets', 'asset_valuations', 'wallet_balance_checks', 'budgets', 'goals']), 'export has every section');
select ok(not (select public.export_household() ? 'invites'), 'export excludes invites');
select is((select jsonb_array_length(public.export_household() -> 'goals')), 3, 'export: goals');
select tests.authenticate_as('carol@t.test');
select is((select public.export_household() #>> '{household,name}'), 'House B', 'export is scoped to my household');
select is((select jsonb_array_length(public.export_household() -> 'transactions')), 0, 'export: other household data not included');
select tests.authenticate_as('frank@t.test');
select throws_ok($$select public.export_household()$$, 'P0001', 'not_in_household', 'export needs a household');
select tests.clear_auth();

-- =============================================================================================
-- Phase 1 fixes: last admin, managed member preferences, Unlogged spend category
-- =============================================================================================
select tests.authenticate_as('alice@t.test');
select throws_ok($$update public.members set role = 'member' where id = tests.member('House A', 'Alice')$$, 'P0001', 'last_admin', 'cannot demote the last admin');
select throws_ok($$update public.members set is_active = false where id = tests.member('House A', 'Alice')$$, 'P0001', 'last_admin', 'cannot deactivate the last admin');
select throws_ok($$delete from public.members where id = tests.member('House A', 'Alice')$$, 'P0001', 'last_admin', 'cannot delete the last admin');
select lives_ok($$update public.members set role = 'admin' where id = tests.member('House A', 'Bob')$$, 'promote bob');
select lives_ok($$update public.members set role = 'member' where id = tests.member('House A', 'Alice')$$, 'with another admin, alice can step down');
select tests.authenticate_as('bob@t.test');
select throws_ok($$update public.members set role = 'member' where id = tests.member('House A', 'Bob')$$, 'P0001', 'last_admin', 'bob is now the last admin');
select lives_ok($$update public.members set role = 'admin' where id = tests.member('House A', 'Alice')$$, 'bob re-promotes alice');
select tests.authenticate_as('alice@t.test');
select lives_ok($$select public.add_managed_member('Granny')$$, 'add managed member');
select tests.clear_auth();
select results_eq($$select date_format::text, time_format::text, number_system::text from public.member_preferences where member_id = tests.member('House A', 'Granny')$$,
  $$values ('DMY_SLASH', 'h12', 'indian')$$, 'managed members get a preferences row with country defaults');
select is((select count(*)::int from public.members m where m.household_id = tests.hid('House A') and not exists (select 1 from public.member_preferences p where p.member_id = m.id)), 0, 'every member has preferences');
select is((select count(*)::int from public.categories where name = 'Unlogged spend' and is_system and kind = 'expense' and household_id in (tests.hid('House A'), tests.hid('House B'))), 2, 'Unlogged spend system category exists in every household');

select * from finish();
rollback;
