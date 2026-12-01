-- create_household / join_household / create_invite / add_managed_member / my_context + admin-only rules.
begin;
select plan(44);
select tests.make_two_households();
select tests.create_user('dave@t.test');
select tests.create_user('erin@t.test');
select tests.create_user('frank@t.test');

-- ---- create_household ---------------------------------------------------------------------
select tests.authenticate_as('alice@t.test');
select throws_ok($$select public.create_household('Again', 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'Alice')$$,
  'P0001', 'already_in_household', 'create_household fails when already in a household');
select tests.clear_auth();

select is((select count(*)::int from public.categories where household_id = tests.hid('House A') and kind = 'expense'), 28, '28 default expense categories (incl. Unlogged spend)');
select is((select count(*)::int from public.categories where household_id = tests.hid('House A') and kind = 'income'), 6, '6 default income categories');
select is((select count(*)::int from public.categories where household_id = tests.hid('House A') and is_system and icon is not null and group_key is not null), 34, 'default categories are system, with icon and group');
select is((select count(*)::int from public.wallets where household_id = tests.hid('House A') and member_id = tests.member('House A', 'Alice')), 2, 'admin gets two wallets');
select results_eq($$select name, kind::text from public.wallets where member_id = tests.member('House A', 'Alice') order by name$$,
  $$values ('Bank (UPI)', 'bank'), ('Cash', 'cash')$$, 'wallets: Cash + Bank (UPI)');
select is((select role::text from public.members where id = tests.member('House A', 'Alice')), 'admin', 'creator is admin');
select is((select gold_unit::text from public.household_settings where household_id = tests.hid('House A')), 'sovereign', 'IN household: sovereign');
select is((select gold_unit::text from public.household_settings where household_id = tests.hid('House B')), 'gram', 'US household: gram');
select results_eq($$select date_format::text, time_format::text, number_system::text from public.member_preferences where member_id = tests.member('House B', 'Carol')$$,
  $$values ('MDY_SLASH', 'h12', 'international')$$, 'prefs default from country (US)');
select results_eq($$select date_format::text, time_format::text, number_system::text from public.member_preferences where member_id = tests.member('House A', 'Alice')$$,
  $$values ('DMY_SLASH', 'h12', 'indian')$$, 'prefs default from country (IN)');
select isnt((select default_wallet_id from public.member_preferences where member_id = tests.member('House A', 'Alice')), null, 'default wallet preset');
select is((select fy_start_month::int from public.households where id = tests.hid('House B')), 1, 'fy_start_month stored');

select tests.authenticate_as('dave@t.test');
select throws_ok($$select public.create_household('', 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'Dave')$$, 'P0001', 'invalid_argument', 'blank name rejected');
select throws_ok($$select public.create_household('X', 'IN', 'INR', 'Not/AZone', 'en-IN', 4, 1, 'Dave')$$, 'P0001', null, 'bad timezone rejected');
select tests.clear_auth();
select tests.authenticate_as_anon();
select throws_ok($$select public.create_household('X', 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'X')$$, '42501', null, 'anon cannot create household');
select tests.clear_auth();

-- ---- invites ---------------------------------------------------------------------------------
select tests.authenticate_as('alice@t.test');
create temp table codes as select public.create_invite() as code;
grant select on codes to authenticated;
select matches((select code from codes), '^[A-HJKMNP-Z2-9]{6}$', 'invite code is 6 unambiguous chars');
select cmp_ok((select expires_at from public.invites where code = (select code from codes)), '>', now() + interval '6 days 23 hours', 'invite expires in ~7 days');
select tests.clear_auth();

-- non-admin cannot create invites / see invites / add managed members / manage members
select tests.authenticate_as('bob@t.test');
select throws_ok($$select public.create_invite()$$, 'P0001', 'not_admin', 'member cannot create invite');
select throws_ok($$select public.add_managed_member('Ghost')$$, 'P0001', 'not_admin', 'member cannot add managed member');
select is((select count(*)::int from public.invites), 0, 'member cannot read invites');
select throws_ok($$insert into public.invites (household_id, code, created_by) values (tests.hid('House A'), 'ZZZZZZ', tests.member('House A', 'Bob'))$$, '42501', null, 'member cannot insert invite');
select throws_ok($$update public.members set role = 'admin' where display_name = 'Bob'$$, 'P0001', 'only an admin can change role or active status', 'member cannot promote self');
select is(tests.affected($$update public.members set display_name = 'Hacked' where display_name = 'Alice'$$), 0, 'member cannot edit another member');
select is(tests.affected($$update public.members set color = 'cat-gold' where display_name = 'Bob'$$), 1, 'member can edit own display fields');
select tests.clear_auth();

-- ---- join_household ---------------------------------------------------------------------------
select tests.authenticate_as('dave@t.test');
select throws_ok($$select public.join_household('NOPE22', 'Dave')$$, 'P0001', 'invalid_invite_code', 'unknown code fails');
select lives_ok(format($$select public.join_household(%L, 'Dave')$$, lower((select code from codes))), 'valid code (any case) joins');
select tests.clear_auth();

select is((select role::text from public.members where display_name = 'Dave'), 'member', 'joiner is a member');
select is((select count(*)::int from public.wallets where member_id = tests.member('House A', 'Dave')), 2, 'joiner gets default wallets');
select isnt((select used_by from public.invites where code = (select code from codes)), null, 'invite marked used');
select is((select count(*)::int from public.member_preferences where member_id = tests.member('House A', 'Dave')), 1, 'joiner has preferences');

select tests.authenticate_as('erin@t.test');
select throws_ok(format($$select public.join_household(%L, 'Erin')$$, (select code from codes)), 'P0001', 'invite_used', 'used code fails');
select tests.clear_auth();

-- expired
select tests.authenticate_as('alice@t.test');
create temp table codes2 as select public.create_invite() as code;
grant select on codes2 to authenticated;
select tests.clear_auth();
update public.invites set expires_at = now() - interval '1 minute' where code = (select code from codes2);
select tests.authenticate_as('erin@t.test');
select throws_ok(format($$select public.join_household(%L, 'Erin')$$, (select code from codes2)), 'P0001', 'invite_expired', 'expired code fails');
select tests.clear_auth();

-- already in a household
select tests.authenticate_as('alice@t.test');
create temp table codes3 as select public.create_invite() as code;
grant select on codes3 to authenticated;
select tests.authenticate_as('carol@t.test');
select throws_ok(format($$select public.join_household(%L, 'Carol2')$$, (select code from codes3)), 'P0001', 'already_in_household', 'member of another household cannot join');
select tests.clear_auth();

-- ---- managed members -------------------------------------------------------------------------
select tests.authenticate_as('alice@t.test');
select lives_ok($$select public.add_managed_member('Managed Mo')$$, 'admin adds managed member');
select tests.clear_auth();
select is((select user_id from public.members where display_name = 'Managed Mo'), null, 'managed member has no user');
select is((select count(*)::int from public.wallets where member_id = tests.member('House A', 'Managed Mo') and name = 'Cash'), 1, 'managed member has Cash wallet');

-- admin cannot smuggle a real user in via direct insert
select tests.authenticate_as('alice@t.test');
select throws_ok($$insert into public.members (household_id, user_id, display_name) values (tests.hid('House A'), tests.uid('frank@t.test'), 'Frank')$$, '42501', null, 'admin cannot insert member with a user_id directly');
-- members_guard: user_id immutable
select throws_ok($$update public.members set user_id = tests.uid('frank@t.test') where display_name = 'Managed Mo'$$, 'P0001', null, 'user_id immutable');

-- ---- my_context -------------------------------------------------------------------------------
select is((select public.my_context() -> 'household' ->> 'name'), 'House A', 'my_context: household');
select is((select public.my_context() -> 'member' ->> 'display_name'), 'Alice', 'my_context: member');
select is((select public.my_context() -> 'settings' ->> 'gold_unit'), 'sovereign', 'my_context: settings');
select is((select public.my_context() -> 'preferences' ->> 'date_format'), 'DMY_SLASH', 'my_context: preferences');
select tests.authenticate_as('frank@t.test');
select is((select public.my_context()), null, 'my_context: null before joining');
select tests.clear_auth();

select * from finish();
rollback;
