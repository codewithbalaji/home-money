-- Perf: transaction list queries on a 100k-row household (budget < 50 ms, index scan, no seq scan
-- on transactions), executed as an authenticated user so RLS is part of the plan.
begin;
select plan(12);
select tests.perf_dataset(100000);
select is((select count(*)::int from public.transactions where household_id = tests.hid('Perf House')), 100000, '100k transactions generated');

select tests.authenticate_as('perf@t.test');
create temp table q (name text, sql text);
grant all on q to authenticated;
insert into q values
  ('first page', $$select t.id, t.kind, t.amount_minor, t.occurred_on, t.note, c.name, w.name, m.display_name
      from public.transactions t
      left join public.categories c on c.id = t.category_id
      join public.wallets w on w.id = t.wallet_id
      join public.members m on m.id = t.member_id
      where t.deleted_at is null order by t.occurred_on desc, t.id desc limit 50$$),
  ('keyset page', $$select t.id, t.kind, t.amount_minor, t.occurred_on from public.transactions t
      where t.deleted_at is null and (t.occurred_on, t.id) < (current_date - 1000, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)
      order by t.occurred_on desc, t.id desc limit 50$$),
  ('date range', $$select t.id, t.amount_minor from public.transactions t
      where t.deleted_at is null and t.occurred_on between current_date - 60 and current_date - 30
      order by t.occurred_on desc, t.id desc limit 50$$);

-- plans
select unalike(tests.explain((select sql from q where name = 'first page')), '%Seq Scan on transactions%', 'first page: no seq scan on transactions');
select alike(tests.explain((select sql from q where name = 'first page')), '%Index%transactions_household_date_idx%', 'first page: uses the household/date index');
select unalike(tests.explain((select sql from q where name = 'keyset page')), '%Seq Scan on transactions%', 'keyset page: no seq scan');
select alike(tests.explain((select sql from q where name = 'keyset page')), '%Index%transactions_household_date_idx%', 'keyset page: uses the household/date index');
select unalike(tests.explain((select sql from q where name = 'date range')), '%Seq Scan on transactions%', 'date range: no seq scan');
select alike(tests.explain((select sql from q where name = 'date range')), '%Index%transactions_household_date_idx%', 'date range: uses the household/date index');

-- category filter: (household_id, category_id) index, then top-N sort of ~4k rows
select unalike(tests.explain(format($$select t.id, t.amount_minor, t.occurred_on from public.transactions t
  where t.category_id = %L and t.deleted_at is null order by t.occurred_on desc, t.id desc limit 50$$, tests.cat('Perf House', 'Grocery'))),
  '%Seq Scan on transactions%', 'category filter: no seq scan');
select unalike(tests.explain(format($$select t.id, t.amount_minor, t.occurred_on from public.transactions t
  where t.member_id = %L and t.deleted_at is null order by t.occurred_on desc, t.id desc limit 50$$, tests.member('Perf House', 'Perf'))),
  '%Seq Scan on transactions%', 'member filter: no seq scan');

-- timings
select performs_ok((select sql from q where name = 'first page'), 50, 'first page < 50 ms');
select performs_ok((select sql from q where name = 'keyset page'), 50, 'keyset page < 50 ms');
select performs_ok((select sql from q where name = 'date range'), 50, 'date range < 50 ms');

select tests.clear_auth();
select * from finish();
rollback;
