-- Cross-household isolation for EVERY table: user of household B cannot see or touch household A.
begin;
select plan(33);
select tests.make_two_households();

-- Remember A's ids (as superuser).
create temp table a_ids as
  select tests.hid('House A') as hid,
         tests.wallet('House A', 'Alice', 'Bank (UPI)') as wallet,
         tests.cat('House A', 'Grocery') as cat,
         tests.member('House A', 'Alice') as member,
         (select id from public.transactions where household_id = tests.hid('House A') limit 1) as txn;
grant select on a_ids to authenticated;

-- Admin of A creates an invite so there is something to leak.
select tests.authenticate_as('alice@t.test');
select lives_ok($$select public.create_invite()$$, 'alice creates invite');
select tests.clear_auth();

select tests.authenticate_as('carol@t.test');

-- SELECT: nothing of A is visible
select is((select count(*)::int from public.households where id = (select hid from a_ids)), 0, 'households: no select');
select is((select count(*)::int from public.household_settings where household_id = (select hid from a_ids)), 0, 'household_settings: no select');
select is((select count(*)::int from public.members where household_id = (select hid from a_ids)), 0, 'members: no select');
select is((select count(*)::int from public.invites where household_id = (select hid from a_ids)), 0, 'invites: no select');
select is((select count(*)::int from public.member_preferences where household_id = (select hid from a_ids)), 0, 'member_preferences: no select');
select is((select count(*)::int from public.wallets where household_id = (select hid from a_ids)), 0, 'wallets: no select');
select is((select count(*)::int from public.categories where household_id = (select hid from a_ids)), 0, 'categories: no select');
select is((select count(*)::int from public.transactions where household_id = (select hid from a_ids)), 0, 'transactions: no select');

-- INSERT into A is rejected
select throws_ok($$insert into public.wallets (household_id, name) values ((select hid from a_ids), 'x')$$, '42501', null, 'wallets: no insert');
select throws_ok($$insert into public.categories (household_id, kind, name) values ((select hid from a_ids), 'expense', 'x')$$, '42501', null, 'categories: no insert');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
  values ((select hid from a_ids), 'expense', 100, current_date, (select wallet from a_ids), (select cat from a_ids), (select member from a_ids), (select member from a_ids))$$,
  '42501', null, 'transactions: no insert');
select throws_ok($$insert into public.members (household_id, display_name) values ((select hid from a_ids), 'x')$$, '42501', null, 'members: no insert');
select throws_ok($$insert into public.invites (household_id, code, created_by) values ((select hid from a_ids), 'ABCDEF', (select member from a_ids))$$, '42501', null, 'invites: no insert');
select throws_ok($$insert into public.household_settings (household_id) values ((select hid from a_ids))$$, '42501', null, 'household_settings: no insert');
select throws_ok($$insert into public.member_preferences (member_id, household_id) values ((select member from a_ids), (select hid from a_ids))$$, '42501', null, 'member_preferences: no insert');
select throws_ok($$insert into public.households (name) values ('x')$$, '42501', null, 'households: no direct insert');

-- UPDATE affects 0 rows
select is(tests.affected($$update public.households set name = 'pwned' where id = (select hid from a_ids)$$), 0, 'households: no update');
select is(tests.affected($$update public.household_settings set gold_unit = 'tola' where household_id = (select hid from a_ids)$$), 0, 'household_settings: no update');
select is(tests.affected($$update public.members set display_name = 'pwned' where household_id = (select hid from a_ids)$$), 0, 'members: no update');
select is(tests.affected($$update public.invites set expires_at = now() where household_id = (select hid from a_ids)$$), 0, 'invites: no update');
select is(tests.affected($$update public.member_preferences set theme = 'dark' where household_id = (select hid from a_ids)$$), 0, 'member_preferences: no update');
select is(tests.affected($$update public.wallets set name = 'pwned' where household_id = (select hid from a_ids)$$), 0, 'wallets: no update');
select is(tests.affected($$update public.categories set name = 'pwned' where household_id = (select hid from a_ids)$$), 0, 'categories: no update');
select is(tests.affected($$update public.transactions set note = 'pwned' where household_id = (select hid from a_ids)$$), 0, 'transactions: no update');

-- DELETE affects 0 rows
select is(tests.affected($$delete from public.households where id = (select hid from a_ids)$$), 0, 'households: no delete');
select is(tests.affected($$delete from public.members where household_id = (select hid from a_ids)$$), 0, 'members: no delete');
select is(tests.affected($$delete from public.invites where household_id = (select hid from a_ids)$$), 0, 'invites: no delete');
select is(tests.affected($$delete from public.wallets where household_id = (select hid from a_ids)$$), 0, 'wallets: no delete');
select is(tests.affected($$delete from public.transactions where household_id = (select hid from a_ids)$$), 0, 'transactions: no delete');

-- Carol cannot point her own transaction at A's wallet (composite FK keeps households separate)
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
  values (tests.hid('House B'), 'expense', 100, current_date, (select wallet from a_ids),
          (select id from public.categories where name = 'Grocery' limit 1), tests.member('House B', 'Carol'), tests.member('House B', 'Carol'))$$,
  '23503', null, 'transactions: cross-household wallet reference rejected');

-- anon sees nothing and cannot call RPCs
select tests.authenticate_as_anon();
select throws_ok($$select count(*) from public.transactions$$, '42501', null, 'anon: no table privileges');
select throws_ok($$select public.create_invite()$$, '42501', null, 'anon: no RPC access');
select tests.clear_auth();

select * from finish();
rollback;
