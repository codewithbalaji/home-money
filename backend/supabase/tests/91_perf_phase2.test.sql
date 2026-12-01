-- Perf: Phase 2/3 report RPCs on the 100k-row household (budget < 50 ms, authenticated user).
-- Plans EXPLAIN the exact RPC body (tests.body). RPCs that read transactions must use a
-- transactions_household_* index (no Seq Scan on transactions). export_household dumps the whole
-- household by definition (100k rows -> ~MBs of jsonb): it only gets a generous time budget.
begin;
select plan(32);
select tests.perf_dataset(100000);

-- small planning data for the perf household (as superuser)
create temp table pid as select tests.hid('Perf House') as hid,
  (select id from public.wallets where household_id = tests.hid('Perf House') order by id limit 1) as wallet,
  (select id from public.members where household_id = tests.hid('Perf House') order by id limit 1) as member;
grant select on pid to authenticated;
insert into public.assets (household_id, kind, name, value_minor, valued_on)
select hid, (array['property', 'savings', 'vehicle', 'investment', 'other'])[i]::public.asset_kind, 'Asset ' || i, 1000000 * i, current_date - 400
from pid, generate_series(1, 5) i;
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps, emi_minor, start_on, due_on, auction_on)
select hid, (array['home_loan', 'gold_loan', 'emi', 'friend'])[i]::public.debt_kind, 'Debt ' || i, 100000000, 900, 2000000,
       current_date - 700, current_date + 10 * i, current_date + 20 * i
from pid, generate_series(1, 4) i;
-- 48 payments per debt over four years (192 debt-linked transactions with splits)
insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by, debt_id)
select pid.hid, 'expense', 2000000, current_date - 30 * m, pid.wallet,
       (select id from public.categories where household_id = pid.hid and name = 'Other EMI'), pid.member, pid.member, d.id
from pid, public.debts d, generate_series(1, 48) m where d.household_id = pid.hid;
insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
select t.household_id, t.id, 1250000, 750000 from public.transactions t where t.household_id = (select hid from pid) and t.debt_id is not null;
insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on)
select hid, 'Bill ' || i, (select id from public.categories where household_id = pid.hid and name = 'Electricity'), 100000, 'monthly', 5, current_date + i
from pid, generate_series(1, 8) i;
insert into public.budgets (household_id, category_id, month, limit_minor)
select pid.hid, c.id, date_trunc('month', current_date - 30 * m)::date, 5000000
from pid, public.categories c, generate_series(0, 2) m
where c.household_id = pid.hid and c.kind = 'expense';
insert into public.goals (household_id, name, target_minor, saved_minor) select hid, 'Goal ' || i, 1000000, 1000 * i from pid, generate_series(1, 3) i;
insert into public.wallet_balance_checks (household_id, wallet_id, checked_on, actual_minor, expected_minor, created_by)
select hid, wallet, current_date - 10 * i, 1000, 2000, member from pid, generate_series(1, 6) i;
analyze public.transactions;
analyze public.debt_payment_splits;

select is((select count(*)::int from public.transactions where household_id = (select hid from pid) and debt_id is not null), 192, 'fixtures: debt payments');

select tests.authenticate_as('perf@t.test');
create temp table r (name text, fn regprocedure, subs text[], call text, txn boolean);
grant all on r to authenticated;
insert into r values
  ('income_by_source', 'public.income_by_source(date,date,uuid[],uuid[])'::regprocedure,
   array['p_from', '(current_date - 365)', 'p_to', '(current_date)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]'],
   'select * from public.income_by_source(current_date - 365, current_date)', true),
  ('member_category_matrix', 'public.member_category_matrix(date,date,uuid[],uuid[])'::regprocedure,
   array['p_from', '(current_date - 60)', 'p_to', '(current_date - 30)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]'],
   'select * from public.member_category_matrix(current_date - 60, current_date - 30)', true),
  ('pivot_year', 'public.pivot_year(date)'::regprocedure,
   array['p_fy_start', '(current_date - 365)::date'],
   'select * from public.pivot_year((current_date - 365)::date)', true),
  ('budget_vs_actual', 'public.budget_vs_actual(date,date)'::regprocedure,
   array['p_from', '(date_trunc(''month'', current_date))::date', 'p_to', '(current_date)'],
   'select * from public.budget_vs_actual(date_trunc(''month'', current_date)::date, current_date)', true),
  ('debt_progress', 'public.debt_progress()'::regprocedure, array[]::text[],
   'select * from public.debt_progress()', true),
  ('debt_outstanding_series', 'public.debt_outstanding_series(date,date)'::regprocedure,
   array['p_from', '(current_date - 700)', 'p_to', '(current_date)'],
   'select * from public.debt_outstanding_series(current_date - 700, current_date)', true),
  ('net_worth_series', 'public.net_worth_series(date,date)'::regprocedure,
   array['p_from', '(current_date - 700)', 'p_to', '(current_date)'],
   'select * from public.net_worth_series(current_date - 700, current_date)', true),
  ('cashflow_series(cycle 5)', 'public.cashflow_series(date,date,uuid[],uuid[],int)'::regprocedure,
   array['p_from', '(current_date - 180)', 'p_to', '(current_date)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]', 'p_cycle_start_day', '5'],
   'select * from public.cashflow_series(current_date - 180, current_date, null, null, 5)', true);

select unalike(tests.explain(tests.body(fn, subs)), '%Seq Scan on transactions%', name || ': no seq scan on transactions') from r where txn order by name;
select alike(tests.explain(tests.body(fn, subs)), '%Index%transactions_household%', name || ': uses a transactions_household_* index') from r where txn order by name;
select performs_ok(call, 50, name || ' < 50 ms') from r order by name;

-- small-table RPCs
select performs_ok('select * from public.upcoming_bills(30)', 50, 'upcoming_bills < 50 ms');
select performs_ok('select * from public.goal_progress()', 50, 'goal_progress < 50 ms');
select performs_ok('select * from public.balance_check_gaps(current_date - 365, current_date)', 50, 'balance_check_gaps < 50 ms');
select performs_ok('select * from public.record_balance_check((select wallet from pid), current_date, 1000)', 150, 'record_balance_check < 150 ms (write path: wallet_balances snapshot + insert; not a screen query)');
select performs_ok($$select * from public.mark_bill_paid((select id from public.bills where name = 'Bill 1'))$$, 50, 'mark_bill_paid < 50 ms');
select performs_ok('select public.export_household()', 5000, 'export_household (100k rows) < 5 s');
select is((select jsonb_array_length(public.export_household() -> 'transactions')), 100192 + 1, 'export_household returns every transaction');
select tests.clear_auth();

select * from finish();
rollback;
