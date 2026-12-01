-- Table constraints, same-household integrity, defaults, currency lock, soft delete.
begin;
select plan(20);
select tests.make_two_households();

create temp table ids as select
  tests.hid('House A') as hid,
  tests.wallet('House A', 'Alice', 'Bank (UPI)') as bank,
  tests.wallet('House A', 'Alice', 'Cash') as cash,
  tests.wallet('House B', 'Carol', 'Bank (UPI)') as b_bank,
  tests.cat('House A', 'Grocery') as grocery,
  tests.cat('House A', 'Salary', 'income') as salary,
  tests.member('House A', 'Alice') as alice;
grant select on ids to authenticated;

select tests.authenticate_as('alice@t.test');

select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, member_id, created_by)
  select hid, 'transfer', 100, current_date, bank, alice, alice from ids$$, '23514', null, 'transfer requires to_wallet_id');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, to_wallet_id, category_id, member_id, created_by)
  select hid, 'expense', 100, current_date, bank, cash, grocery, alice, alice from ids$$, '23514', null, 'expense must not have to_wallet_id');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, to_wallet_id, category_id, member_id, created_by)
  select hid, 'transfer', 100, current_date, bank, cash, grocery, alice, alice from ids$$, '23514', null, 'transfer must not have a category');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, member_id, created_by)
  select hid, 'expense', 100, current_date, bank, alice, alice from ids$$, '23514', null, 'expense requires a category');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, to_wallet_id, member_id, created_by)
  select hid, 'transfer', 100, current_date, bank, bank, alice, alice from ids$$, '23514', null, 'transfer to the same wallet rejected');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
  select hid, 'expense', 0, current_date, bank, grocery, alice, alice from ids$$, '23514', null, 'amount must be > 0 (zero)');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
  select hid, 'expense', -5, current_date, bank, grocery, alice, alice from ids$$, '23514', null, 'amount must be > 0 (negative)');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by, note)
  select hid, 'expense', 100, current_date, bank, grocery, alice, alice, repeat('x', 201) from ids$$, '23514', null, 'note longer than 200 rejected');
select lives_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by, note)
  select hid, 'expense', 100, current_date, bank, grocery, alice, alice, repeat('x', 200) from ids$$, 'note of 200 accepted');
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
  select hid, 'income', 100, current_date, bank, grocery, alice, alice from ids$$, 'P0001', null, 'income cannot use an expense category');
select lives_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, to_wallet_id, member_id, created_by)
  select hid, 'transfer', 5000, current_date, bank, cash, alice, alice from ids$$, 'valid transfer accepted');

-- member_id / created_by default from wallet owner / caller
select lives_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id)
  select hid, 'income', 7700, current_date, bank, salary from ids$$, 'member_id and created_by default');
select is((select member_id from public.transactions where amount_minor = 7700), (select alice from ids), 'member defaults to wallet owner');
select is((select created_by from public.transactions where amount_minor = 7700), (select alice from ids), 'created_by defaults to caller');

-- soft delete is an update
select is(tests.affected($$update public.transactions set deleted_at = now() where amount_minor = 7700$$), 1, 'soft delete via update');
select tests.clear_auth();

-- same-household integrity holds even for superuser writes (composite FKs)
select throws_ok($$insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id, category_id, member_id, created_by)
  select hid, 'expense', 100, current_date, b_bank, grocery, alice, alice from ids$$, '23503', null, 'wallet from another household rejected');
select throws_ok($$insert into public.members (household_id, user_id, display_name)
  values (tests.hid('House B'), tests.uid('alice@t.test'), 'dup')$$, '23505', null, 'one household per user');
select throws_ok($$insert into public.wallets (household_id, name, opening_balance_minor) select hid, 'neg', -1 from ids$$, '23514', null, 'opening balance >= 0');

-- currency lock
select tests.authenticate_as('alice@t.test');
select throws_ok($$update public.households set currency_code = 'USD' where id = (select hid from ids)$$, 'P0001', 'currency cannot be changed after transactions exist', 'currency locked once transactions exist');
select lives_ok($$update public.households set name = 'House A2' where id = (select hid from ids)$$, 'other household fields stay editable');
select tests.clear_auth();
select * from finish();
rollback;
