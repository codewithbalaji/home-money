-- Remove the helper schema installed by 000_helpers.test.sql.
begin;
select plan(1);
drop schema tests cascade;
select ok(not exists (select 1 from pg_namespace where nspname = 'tests'), 'test helpers removed');
select * from finish();
commit;
