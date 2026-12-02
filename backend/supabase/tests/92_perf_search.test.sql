-- Perf: note search (ilike '%term%') on a 100k-row household, as an authenticated user (RLS in plan).
begin;
select plan(3);
select tests.perf_dataset(100000);
-- fake notes on ~half of the rows: a few words, one rare token on ~0.1%
set local session_replication_role = replica;
update public.transactions set note =
  (array['Groceries','Auto fare','Milk and curd','Phone recharge','Lunch with friends','Medicines','Petrol','Salary credit'])[1 + (extract(epoch from created_at)::bigint + abs(hashtext(id::text))) % 8]
  || case when hashtext(id::text) % 1000 = 0 then ' zebra-special' else '' end
where hashtext(id::text) % 2 = 0;
set local session_replication_role = origin;
analyze public.transactions;

select tests.authenticate_as('perf@t.test');
create temp table q (name text, sql text);
grant all on q to authenticated;
insert into q values
  ('common term', $$select t.id from public.transactions t where t.deleted_at is null and t.note ilike '%milk%'
      order by t.occurred_on desc, t.id desc limit 51$$),
  ('rare term', $$select t.id from public.transactions t where t.deleted_at is null and t.note ilike '%zebra-special%'
      order by t.occurred_on desc, t.id desc limit 51$$),
  ('no match', $$select t.id from public.transactions t where t.deleted_at is null and t.note ilike '%qqqqqqq%'
      order by t.occurred_on desc, t.id desc limit 51$$);
select performs_ok((select sql from q where name = 'common term'), 150, 'common term search < 150 ms');
select performs_ok((select sql from q where name = 'rare term'), 150, 'rare term search < 150 ms');
select performs_ok((select sql from q where name = 'no match'), 150, 'no-match search (full household scan) < 150 ms');
select tests.clear_auth();
select * from finish();
rollback;
