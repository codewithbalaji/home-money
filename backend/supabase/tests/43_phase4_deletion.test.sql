-- Phase 4: account deletion (members_guard + last-admin blocker) and household deletion grace/purge.
begin;
select plan(30);
select tests.make_two_households();  -- House A: alice (admin) + bob; House B: carol (admin)
select tests.create_user('dave@t.test');

-- ---- members_guard -------------------------------------------------------------------------
select tests.authenticate_as('alice@t.test');
select throws_ok($$update public.members set user_id = null where display_name = 'Bob'$$, 'P0001',
  'members.household_id and members.user_id are immutable', 'a signed-in admin still cannot detach a login');
select tests.clear_auth();

-- ---- account_deletion_blocker ----------------------------------------------------------------
select is(public.account_deletion_blocker(tests.uid('alice@t.test')), 'last_admin',
  'last admin with another login member is blocked');
select is(public.account_deletion_blocker(tests.uid('bob@t.test')), null, 'plain member may delete');
select is(public.account_deletion_blocker(tests.uid('carol@t.test')), null, 'sole admin of a one-person household may delete');
select is(public.account_deletion_blocker(tests.uid('dave@t.test')), null, 'user without household may delete');
select tests.authenticate_as('alice@t.test');
select is(public.my_account_deletion_blocker(), 'last_admin', 'my_account_deletion_blocker for the caller');
select tests.clear_auth();
select tests.authenticate_as('alice@t.test');
select throws_ok($$select public.account_deletion_blocker(tests.uid('bob@t.test'))$$, '42501', null, 'blocker for arbitrary users is service-only');
select tests.clear_auth();

-- promote bob: alice may now leave
select tests.authenticate_as('alice@t.test');
update public.members set role = 'admin' where display_name = 'Bob';
select tests.clear_auth();
select is(public.account_deletion_blocker(tests.uid('alice@t.test')), null, 'another admin exists: not blocked');

-- ---- deleting the auth user keeps the member row (set null) ----------------------------------
delete from auth.users where email = 'alice@t.test';
select is((select user_id from public.members where household_id = tests.hid('House A') and display_name = 'Alice'), null,
  'deleted login: member row stays, user_id null');
select is((select count(*)::int from public.members where household_id = tests.hid('House A')), 2, 'household keeps both members');
select cmp_ok((select count(*)::int from public.transactions where household_id = tests.hid('House A')), '>', 0, 'household data stays');
select is((select count(*)::int from public.members where household_id = tests.hid('House A') and user_id is null), 1, 'alice is now a managed member');

-- ---- household deletion RPCs -------------------------------------------------------------------
select tests.authenticate_as('bob@t.test');  -- admin now
select throws_ok($$select public.request_household_deletion('house a')$$, 'P0001', 'name_mismatch', 'name must match exactly');
select throws_ok($$update public.households set deletion_requested_at = now() - interval '30 days'$$, 'P0001', null,
  'direct update of deletion_requested_at is rejected');
select isnt(public.request_household_deletion('House A'), null, 'admin requests deletion');
select isnt(public.my_context() -> 'household' ->> 'deletion_requested_at', null, 'my_context household carries the date');
select isnt(public.my_context() ->> 'deletion_requested_at', null, 'my_context top-level carries the date');
select tests.clear_auth();

-- idempotent: second request keeps the first date
update public.households set deletion_requested_at = now() - interval '2 days' where id = tests.hid('House A');
select tests.authenticate_as('bob@t.test');
select cmp_ok(public.request_household_deletion('House A'), '<', now() - interval '1 day', 'repeat request keeps original date');
select tests.clear_auth();

-- non-admin / outsiders
select tests.authenticate_as('carol@t.test');
select throws_ok($$select public.request_household_deletion('House A')$$, 'P0001', 'name_mismatch', 'cannot request another household by name');
select tests.clear_auth();
select tests.authenticate_as('dave@t.test');
select throws_ok($$select public.request_household_deletion('x')$$, 'P0001', 'not_in_household', 'no household: rejected');
select throws_ok($$select public.cancel_household_deletion()$$, 'P0001', 'not_in_household', 'cancel without household rejected');
select tests.clear_auth();
select tests.authenticate_as_anon();
select throws_ok($$select public.request_household_deletion('x')$$, '42501', null, 'anon cannot request deletion');
select tests.clear_auth();

-- ---- purge --------------------------------------------------------------------------------------
select is(private.purge_households(), 0, 'nothing older than 7 days yet');
update public.households set deletion_requested_at = now() - interval '8 days' where id = tests.hid('House A');
update public.households set deletion_requested_at = now() - interval '6 days' where id = tests.hid('House B');
select is(private.purge_households(), 1, 'purges only households requested more than 7 days ago');
select is((select count(*)::int from public.households where name = 'House A'), 0, 'House A purged');
select is((select count(*)::int from public.transactions where household_id = tests.hid('House B')) > 0
  and (select count(*)::int from public.households where name = 'House B') = 1, true, 'House B (in grace) untouched');
select is((select count(*)::int from auth.users where email = 'bob@t.test'), 1, 'auth users survive a purge');

-- bob can onboard again, and cancel works
select tests.authenticate_as('bob@t.test');
select is(public.my_context(), null, 'purged user has no household');
select isnt(public.create_household('House A2', 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'Bob'), null, 'can onboard again');
select tests.clear_auth();
select tests.authenticate_as('carol@t.test');
select public.cancel_household_deletion();
select is((select deletion_requested_at from public.households where name = 'House B'), null, 'cancel clears the request');
select tests.clear_auth();

select * from finish();
rollback;
