-- Offline-queue replay safety: mark_bill_paid / record_debt_payment with a client transaction id.
begin;
select plan(16);
select tests.make_two_households();
delete from public.transactions;
create temp table ids as select
  tests.hid('House A') as hid,
  tests.wallet('House A', 'Alice', 'Bank (UPI)') as bank,
  tests.wallet('House B', 'Carol', 'Bank (UPI)') as c_bank;
grant select on ids to authenticated;
insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on, default_wallet_id)
select hid, 'rent', tests.cat('House A', 'Electricity'), 200000, 'monthly', 10, '2026-12-10', bank from ids;
insert into public.bills (household_id, name, category_id, amount_minor, frequency, due_day, next_due_on, default_wallet_id)
select hid, 'once', tests.cat('House A', 'Electricity'), 90000, 'once', 10, '2026-12-10', bank from ids;
insert into public.debts (household_id, kind, name, principal_minor, interest_rate_bps)
select hid, 'home_loan', 'Loan', 1000000, 850 from ids;
create temp table ref as select
  (select id from public.bills where name = 'rent' and household_id = (select hid from ids)) as rent,
  (select id from public.bills where name = 'once' and household_id = (select hid from ids)) as once_bill,
  (select id from public.debts where name = 'Loan' and household_id = (select hid from ids)) as debt;
grant select on ref to authenticated;

select tests.authenticate_as('alice@t.test');
-- mark_bill_paid
select results_eq($$select transaction_id, next_due_on::text from public.mark_bill_paid((select rent from ref), p_transaction_id => '11111111-1111-4111-8111-111111111111')$$,
  $$values ('11111111-1111-4111-8111-111111111111'::uuid, '2027-01-10')$$, 'first call uses the client id and advances the bill');
select results_eq($$select transaction_id, next_due_on::text, is_active from public.mark_bill_paid((select rent from ref), p_transaction_id => '11111111-1111-4111-8111-111111111111')$$,
  $$values ('11111111-1111-4111-8111-111111111111'::uuid, '2027-01-10', true)$$, 'replay returns the same id and current state');
select is((select count(*)::int from public.transactions where bill_id = (select rent from ref)), 1, 'replay created no second transaction');
select is((select next_due_on::text from public.bills where id = (select rent from ref)), '2027-01-10', 'replay did not advance the bill again');
select results_eq($$select next_due_on::text from public.mark_bill_paid((select rent from ref))$$, $$values ('2027-02-10')$$, 'without an id it still works as before');
-- a one-off bill deactivates; its replay still succeeds (no bill_inactive)
select lives_ok($$select * from public.mark_bill_paid((select once_bill from ref), p_transaction_id => '22222222-2222-4222-8222-222222222222')$$, 'once bill paid');
select results_eq($$select transaction_id, is_active from public.mark_bill_paid((select once_bill from ref), p_transaction_id => '22222222-2222-4222-8222-222222222222')$$,
  $$values ('22222222-2222-4222-8222-222222222222'::uuid, false)$$, 'replay after the bill went inactive returns the existing result');
select throws_ok($$select * from public.mark_bill_paid((select once_bill from ref), p_transaction_id => '33333333-3333-4333-8333-333333333333')$$, 'P0001', 'bill_inactive', 'a new id on an inactive bill is still rejected');

-- record_debt_payment
select is((select public.record_debt_payment((select debt from ref), 10000, 9000, 1000, (select bank from ids), p_transaction_id => '44444444-4444-4444-8444-444444444444')),
  '44444444-4444-4444-8444-444444444444'::uuid, 'debt payment uses the client id');
select is((select public.record_debt_payment((select debt from ref), 10000, 9000, 1000, (select bank from ids), p_transaction_id => '44444444-4444-4444-8444-444444444444')),
  '44444444-4444-4444-8444-444444444444'::uuid, 'replay returns the same id');
select is((select count(*)::int from public.transactions where debt_id = (select debt from ref)), 1, 'replay created no second debt transaction');
select is((select outstanding_minor from public.debts where id = (select debt from ref)), 991000::bigint, 'replay did not reduce outstanding again');
select is((select count(*)::int from public.debt_payment_splits where transaction_id = '44444444-4444-4444-8444-444444444444'), 1, 'one split row');

-- an id owned by another household is never reused or leaked
select tests.authenticate_as('carol@t.test');
select lives_ok($$insert into public.transactions (id, kind, amount_minor, occurred_on, wallet_id, category_id)
  values ('55555555-5555-4555-8555-555555555555', 'expense', 100, current_date, (select c_bank from ids), tests.cat('House B', 'Electricity'))$$, 'carol creates a transaction');
select tests.authenticate_as('alice@t.test');
select throws_ok($$select public.record_debt_payment((select debt from ref), 100, 100, 0, (select bank from ids), p_transaction_id => '55555555-5555-4555-8555-555555555555')$$,
  'P0001', 'invalid_argument: transaction_id', 'id owned by another household is rejected');
select is((select outstanding_minor from public.debts where id = (select debt from ref)), 991000::bigint, 'and changed nothing');
select tests.clear_auth();
select * from finish();
rollback;
