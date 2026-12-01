-- Report RPC correctness on a small fixed dataset (amounts in minor units).
begin;
select plan(22);
select tests.make_two_households();
delete from public.transactions;  -- drop the fixture's default rows; this file controls all data

update public.wallets set opening_balance_minor = 1000000 where id = tests.wallet('House A', 'Alice', 'Bank (UPI)');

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

select pg_temp.t('income',   5000000, '2026-01-05', 'Alice', 'Bank (UPI)', 'Salary');
select pg_temp.t('expense',   200000, '2026-01-10', 'Alice', 'Bank (UPI)', 'Grocery');
select pg_temp.t('expense',   150000, '2026-01-12', 'Alice', 'Bank (UPI)', 'Electricity');
select pg_temp.t('transfer',  300000, '2026-01-15', 'Alice', 'Bank (UPI)', null, 'Alice', 'Cash');
select pg_temp.t('expense',  1000000, '2026-01-20', 'Alice', 'Bank (UPI)', 'Home loan EMI');
select pg_temp.t('expense',   100000, '2026-02-03', 'Bob',   'Bank (UPI)', 'Grocery');
select pg_temp.t('income',    900000, '2026-02-04', 'Alice', 'Bank (UPI)', 'Rent');
select pg_temp.t('expense',    50000, '2026-02-10', 'Alice', 'Cash',       'Food outside');
select pg_temp.t('expense',    70000, '2026-02-11', 'Alice', 'Bank (UPI)', 'Grocery', p_deleted => true);
select pg_temp.t('transfer',  100000, '2026-02-20', 'Alice', 'Bank (UPI)', null, 'Bob', 'Bank (UPI)');
select pg_temp.t('expense',    30000, '2026-03-01', 'Bob',   'Bank (UPI)', 'Grocery');

select tests.authenticate_as('alice@t.test');

-- period_summary
select results_eq($$select income_minor, expense_minor, net_minor, transfers_minor, txn_count, transfer_count
  from public.period_summary('2026-01-01', '2026-01-31')$$,
  $$values (5000000::bigint, 1350000::bigint, 3650000::bigint, 300000::bigint, 4, 1)$$,
  'period_summary Jan: transfers excluded from income/expense');
select results_eq($$select income_minor, expense_minor, transfers_minor, txn_count from public.period_summary('2026-02-01', '2026-02-28')$$,
  $$values (900000::bigint, 150000::bigint, 100000::bigint, 3)$$, 'period_summary Feb: soft-deleted excluded');
select results_eq($$select expense_minor, income_minor, transfers_minor from public.period_summary('2026-01-01', '2026-02-28', array[tests.wallet('House A', 'Alice', 'Cash')])$$,
  $$values (50000::bigint, 0::bigint, 300000::bigint)$$, 'period_summary wallet filter (transfer matches either end)');
select results_eq($$select expense_minor, income_minor from public.period_summary('2026-01-01', '2026-02-28', null, array[tests.member('House A', 'Bob')])$$,
  $$values (100000::bigint, 0::bigint)$$, 'period_summary member filter');
select results_eq($$select income_minor, expense_minor, txn_count from public.period_summary('2025-01-01', '2025-01-31')$$,
  $$values (0::bigint, 0::bigint, 0)$$, 'period_summary empty range is zeros');

-- cashflow_series
select results_eq($$select month::text, income_minor, expense_minor, fixed_expense_minor, everyday_expense_minor, net_minor
  from public.cashflow_series('2026-01-01', '2026-03-31')$$,
  $$values ('2026-01-01', 5000000::bigint, 1350000::bigint, 1150000::bigint, 200000::bigint, 3650000::bigint),
           ('2026-02-01', 900000::bigint, 150000::bigint, 0::bigint, 150000::bigint, 750000::bigint),
           ('2026-03-01', 0::bigint, 30000::bigint, 0::bigint, 30000::bigint, -30000::bigint)$$,
  'cashflow_series: monthly, fixed vs everyday, zero months filled');

-- category_breakdown
select results_eq($$select category_name, amount_minor, share_pct, txn_count from public.category_breakdown('2026-01-01', '2026-02-28')
  where kind = 'expense'$$,
  $$values ('Home loan EMI', 1000000::bigint, 66.7::numeric, 1), ('Grocery', 300000::bigint, 20.0::numeric, 2),
           ('Electricity', 150000::bigint, 10.0::numeric, 1), ('Food outside', 50000::bigint, 3.3::numeric, 1)$$,
  'category_breakdown expense: amounts, share, counts');
select results_eq($$select category_name, amount_minor from public.category_breakdown('2026-01-01', '2026-02-28') where kind = 'income' order by amount_minor desc$$,
  $$values ('Salary', 5000000::bigint), ('Rent', 900000::bigint)$$, 'category_breakdown income');

-- member_breakdown
select results_eq($$select display_name, income_minor, expense_minor, top_category_name from public.member_breakdown('2026-01-01', '2026-02-28')
  order by display_name$$,
  $$values ('Alice', 5900000::bigint, 1400000::bigint, 'Home loan EMI'), ('Bob', 0::bigint, 100000::bigint, 'Grocery')$$,
  'member_breakdown');

-- daily_spend
select results_eq($$select day::text, total_minor, txn_count, top_category_name from public.daily_spend('2026-01-01', '2026-02-28') order by day$$,
  $$values ('2026-01-10', 200000::bigint, 1, 'Grocery'), ('2026-01-12', 150000::bigint, 1, 'Electricity'),
           ('2026-01-20', 1000000::bigint, 1, 'Home loan EMI'), ('2026-02-03', 100000::bigint, 1, 'Grocery'),
           ('2026-02-10', 50000::bigint, 1, 'Food outside')$$,
  'daily_spend: expenses only, soft-deleted excluded');

-- wallet_balances
select results_eq($$select m.display_name, w.name, w.balance_minor from public.wallet_balances('2026-02-28') w
  join public.members m on m.id = w.member_id order by m.display_name, w.name$$,
  $$values ('Alice', 'Bank (UPI)', 5150000::bigint), ('Alice', 'Cash', 250000::bigint), ('Bob', 'Bank (UPI)', 0::bigint), ('Bob', 'Cash', 0::bigint)$$,
  'wallet_balances after transfers (as of Feb 28)');
select is((select balance_minor from public.wallet_balances('2026-03-31') w where w.wallet_id = tests.wallet('House A', 'Bob', 'Bank (UPI)')), -30000::bigint, 'wallet_balances includes later txns');
select is((select balance_minor from public.wallet_balances('2026-01-14') w where w.wallet_id = tests.wallet('House A', 'Alice', 'Cash')), 0::bigint, 'wallet_balances before the transfer');
select is((select sum(balance_minor)::bigint from public.wallet_balances()), (select sum(balance_minor)::bigint from public.wallet_balances(current_date)), 'wallet_balances(null) = today');
select is((select sum(balance_minor)::bigint from public.wallet_balances('2026-02-28')), 5400000::bigint, 'transfers net to zero across wallets (opening 1,000,000 + income 5,900,000 - expense 1,500,000)');

-- household timezone decides "today"
select tests.clear_auth();
select tests.authenticate_as('carol@t.test');
select is((select count(*)::int from public.wallet_balances()), 2, 'wallet_balances only shows own household wallets');
select results_eq($$select income_minor, expense_minor, transfers_minor, txn_count from public.period_summary('2026-01-01', '2026-03-31')$$,
  $$values (0::bigint, 0::bigint, 0::bigint, 0)$$, 'other household sees none of A''s data in reports');
select is((select count(*)::int from public.category_breakdown('2026-01-01', '2026-03-31')), 0, 'category_breakdown isolated');
select is((select count(*)::int from public.daily_spend('2026-01-01', '2026-03-31')), 0, 'daily_spend isolated');
select results_eq($$select display_name from public.member_breakdown('2026-01-01', '2026-03-31')$$, $$values ('Carol')$$, 'member_breakdown shows only own members');
select tests.clear_auth();

-- soft delete after the fact removes a txn from totals
select tests.authenticate_as('alice@t.test');
select is(tests.affected($$update public.transactions set deleted_at = now() where amount_minor = 200000 and kind = 'expense'$$), 1, 'soft delete a transaction');
select is((select expense_minor from public.period_summary('2026-01-01', '2026-01-31')), 1150000::bigint, 'deleted txn no longer in totals');
select tests.clear_auth();

select * from finish();
rollback;
