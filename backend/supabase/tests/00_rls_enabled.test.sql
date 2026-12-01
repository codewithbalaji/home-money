-- Every table in public must have RLS enabled (AGENTS.md, docs/TESTING.md).
-- Plan = 1 (sanity pass, so the plan is valid with zero tables) + one check per table.
begin;
select plan(1 + (select count(*)::int from pg_tables where schemaname = 'public'));

select pass('rls check ran');

select ok(
  (select c.relrowsecurity
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = t.tablename),
  format('RLS enabled on public.%I', t.tablename)
)
from pg_tables t
where t.schemaname = 'public'
order by t.tablename;

select * from finish();
rollback;
