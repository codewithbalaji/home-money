-- Perf: every report RPC on a 100k-row household (budget < 50 ms), as an authenticated user.
-- Plan checks EXPLAIN the exact body of each RPC (tests.body substitutes literals for params).
-- Expected: a transactions_household_* index drives the scan; no Seq Scan on transactions.
-- Exception: wallet_balances aggregates the household's WHOLE history by definition (opening +
-- all flows up to a date), so it legitimately reads ~100% of the household's rows; we assert the
-- time budget rather than a plan shape for it.
begin;
select plan(21);
select tests.perf_dataset(100000);
select tests.authenticate_as('perf@t.test');

create temp table r (name text, fn regprocedure, subs text[], call text);
grant all on r to authenticated;
-- ~one month (about 1% of rows) for most; six months for the cash-flow series
insert into r values
  ('period_summary', 'public.period_summary(date,date,uuid[],uuid[])'::regprocedure,
   array['p_from', '(current_date - 60)', 'p_to', '(current_date - 30)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]'],
   'select * from public.period_summary(current_date - 60, current_date - 30)'),
  ('cashflow_series', 'public.cashflow_series(date,date,uuid[],uuid[],int)'::regprocedure,
   array['p_from', '(current_date - 180)', 'p_to', '(current_date)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]', 'p_cycle_start_day', 'null::int'],
   'select * from public.cashflow_series(current_date - 180, current_date)'),
  ('category_breakdown', 'public.category_breakdown(date,date,uuid[],uuid[])'::regprocedure,
   array['p_from', '(current_date - 60)', 'p_to', '(current_date - 30)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]'],
   'select * from public.category_breakdown(current_date - 60, current_date - 30)'),
  ('member_breakdown', 'public.member_breakdown(date,date,uuid[],uuid[])'::regprocedure,
   array['p_from', '(current_date - 60)', 'p_to', '(current_date - 30)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]'],
   'select * from public.member_breakdown(current_date - 60, current_date - 30)'),
  ('daily_spend', 'public.daily_spend(date,date,uuid[],uuid[])'::regprocedure,
   array['p_from', '(current_date - 60)', 'p_to', '(current_date - 30)', 'p_wallet_ids', 'null::uuid[]', 'p_member_ids', 'null::uuid[]'],
   'select * from public.daily_spend(current_date - 60, current_date - 30)'),
  ('category_usage_counts', 'public.category_usage_counts(date,uuid)'::regprocedure,
   array['p_since', '(current_date - 90)', 'p_member_id', 'null::uuid'],
   'select * from public.category_usage_counts()');

select unalike(tests.explain(tests.body(fn, subs)), '%Seq Scan on transactions%', name || ': no seq scan on transactions') from r order by name;
select alike(tests.explain(tests.body(fn, subs)), '%Index%transactions_household%', name || ': uses a transactions_household_* index') from r order by name;
select performs_ok(call, 50, name || ' < 50 ms') from r order by name;

-- wallet_balances: whole-history aggregate (see header)
select performs_ok('select * from public.wallet_balances()', 50, 'wallet_balances < 50 ms');
select is((select count(*)::int from public.wallet_balances()), 5, 'wallet_balances returns the household wallets');
select pass('wallet_balances plan is a full household aggregate by design');
select tests.clear_auth();
select * from finish();
rollback;
