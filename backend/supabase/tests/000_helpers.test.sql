-- Test helpers (schema `tests`), installed once and removed by 99_teardown.test.sql.
-- Local equivalents of basejump's create_supabase_user / authenticate_as, plus fixtures.
-- This file commits (no rollback) on purpose so later files can use the helpers.
begin;
select plan(1);

create schema if not exists tests;
grant usage on schema tests to public;

create or replace function tests.create_user(p_email text) returns uuid
language plpgsql as $$
declare uid uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', p_email,
    '', now(), '{}', '{}', now(), now(), '', '', '', '');
  return uid;
end $$;

create or replace function tests.uid(p_email text) returns uuid
language sql stable security definer as $$ select id from auth.users where email = p_email $$;

-- Act as a signed-in user (RLS applies) until clear_auth() / end of transaction.
create or replace function tests.authenticate_as(p_email text) returns void
language plpgsql as $$
declare uid uuid;
begin
  execute 'reset role';
  uid := tests.uid(p_email);
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'email', p_email)::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function tests.authenticate_as_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  execute 'set local role anon';
end $$;

create or replace function tests.clear_auth() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

-- Household A: alice (admin) + bob (member via invite); household B: carol (admin).
-- Each has wallets (default Cash + Bank), categories, and a few transactions.
create or replace function tests.make_two_households() returns void
language plpgsql as $$
declare code text;
begin
  perform tests.create_user('alice@t.test');
  perform tests.create_user('bob@t.test');
  perform tests.create_user('carol@t.test');
  perform tests.authenticate_as('alice@t.test');
  perform public.create_household('House A', 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'Alice');
  code := public.create_invite();
  perform tests.authenticate_as('bob@t.test');
  perform public.join_household(code, 'Bob');
  perform tests.authenticate_as('carol@t.test');
  perform public.create_household('House B', 'US', 'USD', 'America/New_York', 'en-US', 1, 0, 'Carol');
  perform tests.clear_auth();
  insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
  select w.household_id, 'expense', 10000, current_date, w.id,
         (select c.id from public.categories c where c.household_id = w.household_id and c.name = 'Grocery'),
         w.member_id, w.member_id
  from public.wallets w where w.name = 'Bank (UPI)';
end $$;

create or replace function tests.hid(p_name text) returns uuid
language sql stable as $$ select id from public.households where name = p_name $$;

create or replace function tests.wallet(p_household text, p_member text, p_name text) returns uuid
language sql stable as $$
  select w.id from public.wallets w join public.members m on m.id = w.member_id
  where m.household_id = tests.hid(p_household) and m.display_name = p_member and w.name = p_name $$;

create or replace function tests.cat(p_household text, p_name text, p_kind public.category_kind default 'expense')
returns uuid language sql stable as $$
  select id from public.categories where household_id = tests.hid(p_household) and name = p_name and kind = p_kind $$;

create or replace function tests.member(p_household text, p_name text) returns uuid
language sql stable as $$
  select id from public.members where household_id = tests.hid(p_household) and display_name = p_name $$;

-- EXPLAIN a statement and return the plan as text (runs as the current role, so RLS is in the plan).
create or replace function tests.explain(p_sql text) returns text
language plpgsql as $$
declare line text; plan text := '';
begin
  for line in execute 'explain ' || p_sql loop plan := plan || line || E'\n'; end loop;
  return plan;
end $$;

-- The body of an SQL-language function with named params replaced by literals
-- (pairs: name1, literal1, name2, literal2 ...) so the exact RPC query can be EXPLAINed.
create or replace function tests.body(p_fn regprocedure, p_subs text[]) returns text
language plpgsql as $$
declare src text; i int;
begin
  select prosrc into src from pg_proc where oid = p_fn;
  for i in 1..coalesce(array_length(p_subs, 1), 0) by 2 loop
    src := regexp_replace(src, '\m' || p_subs[i] || '\M', p_subs[i + 1], 'g');
  end loop;
  return regexp_replace(src, ';\s*$', '');
end $$;

-- Perf dataset (TESTING.md § Performance): household 'Perf House' (user perf@t.test) with
-- p_rows deterministic fake transactions spread over ~8 years (80% expense, 12% income, 4% transfer),
-- plus 4 small other households so the table is not single-tenant. Run as superuser; ends with ANALYZE.
create or replace function tests.perf_dataset(p_rows int default 100000) returns void
language plpgsql as $$
declare h uuid; n int; code text;
begin
  perform tests.create_user('perf@t.test');
  perform tests.authenticate_as('perf@t.test');
  perform public.create_household('Perf House', 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'Perf');
  perform public.add_managed_member('P2');
  perform public.add_managed_member('P3');
  perform public.add_managed_member('P4');
  perform tests.clear_auth();
  for n in 1..4 loop
    perform tests.create_user('other' || n || '@t.test');
    perform tests.authenticate_as('other' || n || '@t.test');
    perform public.create_household('Other ' || n, 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'Owner ' || n);
    perform tests.clear_auth();
  end loop;

  set local session_replication_role = replica;  -- skip triggers/FK checks while bulk loading
  for h, n in select id, case when name = 'Perf House' then p_rows else 2000 end
              from public.households loop
    insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id,
      to_wallet_id, category_id, member_id, created_by)
    select h, g.k, 100 + (i * 37) % 500000, current_date - (i % 2920),
           ws.ids[1 + i % ws.n],
           case when g.k = 'transfer' then ws.ids[1 + (i + 1) % ws.n] end,
           case g.k when 'expense' then ce.ids[1 + (i * 7) % ce.n]
                    when 'income' then ci.ids[1 + (i * 3) % ci.n] end,
           ms.ids[1 + i % ms.n], ms.ids[1 + i % ms.n]
    from generate_series(1, n) i
    cross join lateral (select (case when i % 25 = 0 then 'transfer' when i % 8 = 0 then 'income'
                                     else 'expense' end)::public.txn_kind as k) g
    cross join (select array_agg(id) ids, count(*)::int n from public.wallets where household_id = h) ws
    cross join (select array_agg(id) ids, count(*)::int n from public.categories
                where household_id = h and kind = 'expense') ce
    cross join (select array_agg(id) ids, count(*)::int n from public.categories
                where household_id = h and kind = 'income') ci
    cross join (select array_agg(id) ids, count(*)::int n from public.members where household_id = h) ms;
  end loop;
  -- Deterministic planner statistics: other tests/devs leave households behind in a shared local DB,
  -- which skews the per-household row estimates the plans depend on. Keep only this dataset's
  -- tenants (Perf House + 4 others) in transactions/wallets/members/categories for the test (rolled back).
  delete from public.transactions
   where household_id not in (select id from public.households where name = 'Perf House' or name like 'Other _');
  delete from public.wallets
   where household_id not in (select id from public.households where name = 'Perf House' or name like 'Other _');
  delete from public.members
   where household_id not in (select id from public.households where name = 'Perf House' or name like 'Other _');
  delete from public.categories
   where household_id not in (select id from public.households where name = 'Perf House' or name like 'Other _');
  set local session_replication_role = origin;
  analyze public.transactions;
  analyze public.members;
  analyze public.categories;
  analyze public.wallets;
end $$;

-- Rows affected by a DML statement (as the current role).
create or replace function tests.affected(p_dml text) returns int
language plpgsql as $$
declare n int;
begin
  execute p_dml;
  get diagnostics n = row_count;
  return n;
end $$;

select ok(true, 'test helpers installed');
select * from finish();
commit;
