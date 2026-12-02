-- =============================================================================
-- Example Family: FAKE data for local dev, tests, screenshots, public demo.
-- Deterministic (setseed) and relative to today: ~3 months of history ending today.
-- Dev logins (DEV ONLY, never use these anywhere real): see backend/README.md
--   lakshmi@example.com (admin) / ravi@example.com / arun@example.com / priya@example.com
--   password: password123
-- =============================================================================

create schema seed_tmp;

-- "Today" in the household timezone (Asia/Kolkata), not the server's UTC date, so data near
-- midnight IST is consistent with what the app shows.
create function seed_tmp.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

-- Auth users (bcrypt via pgcrypto). Token columns must be '' (not null) for GoTrue.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, reauthentication_token, phone_change, phone_change_token
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'lakshmi@example.com'),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'ravi@example.com'),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'arun@example.com'),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'priya@example.com')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider,
                             last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u where u.email like '%@example.com';

-- Act as a user for auth.uid() inside the RPCs.
create function seed_tmp.act_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    (select id::text from auth.users where email = p_email), false);
end $$;

-- Insert one transaction by names (wallet "Bank (UPI)"/"Cash" of a member, category by name).
create function seed_tmp.add(
  p_kind public.txn_kind, p_rupees numeric, p_on date, p_member text, p_wallet text,
  p_category text default null, p_to_member text default null, p_to_wallet text default null,
  p_method public.payment_method default 'upi', p_note text default null
) returns void language plpgsql as $$
declare
  hid uuid; mid uuid; wid uuid; towid uuid; cid uuid;
begin
  select m.household_id, m.id into hid, mid from public.members m where m.display_name = p_member;
  select w.id into wid from public.wallets w where w.member_id = mid and w.name = p_wallet;
  if p_to_member is not null then
    select w.id into towid from public.wallets w
      join public.members m on m.id = w.member_id
     where m.display_name = p_to_member and w.name = p_to_wallet;
  end if;
  if p_category is not null then
    select c.id into cid from public.categories c
     where c.household_id = hid and c.name = p_category and c.kind::text = p_kind::text;
  end if;
  insert into public.transactions (household_id, kind, amount_minor, occurred_on, wallet_id,
    to_wallet_id, category_id, member_id, payment_method, note, created_by)
  values (hid, p_kind, round(p_rupees) * 100, p_on, wid, towid, cid, mid, p_method, p_note, mid);
end $$;

create function seed_tmp.rnd(lo int, hi int) returns int language sql as $$
  select lo + floor(random() * (hi - lo + 1))::int $$;

do $$
declare
  lak_code text; rav_code text; aru_code text;
  d date; dom int; dow int; mo int;
  members text[] := array['Lakshmi', 'Ravi', 'Arun'];
  who text;
begin
  perform setseed(0.42);

  -- Household via the real RPCs.
  perform seed_tmp.act_as('lakshmi@example.com');
  perform public.create_household('Example Family', 'IN', 'INR', 'Asia/Kolkata', 'en-IN', 4, 1, 'Lakshmi');
  lak_code := public.create_invite();
  rav_code := public.create_invite();
  aru_code := public.create_invite();
  perform public.add_managed_member('Paati') ;  -- login-less example (grandmother)
  perform seed_tmp.act_as('ravi@example.com');
  perform public.join_household(rav_code, 'Ravi');
  perform seed_tmp.act_as('arun@example.com');
  perform public.join_household(aru_code, 'Arun');
  perform seed_tmp.act_as('priya@example.com');
  perform public.join_household(lak_code, 'Priya');
  perform set_config('request.jwt.claim.sub', '', false);

  -- Opening balances
  update public.wallets w set opening_balance_minor = v.amt * 100
  from (values ('Lakshmi', 'Bank (UPI)', 40000), ('Lakshmi', 'Cash', 3000),
               ('Arun', 'Bank (UPI)', 30000), ('Ravi', 'Bank (UPI)', 20000),
               ('Priya', 'Cash', 500)) as v(member, wallet, amt)
  join public.members m on m.display_name = v.member
  where w.member_id = m.id and w.name = v.wallet;

  for d in select g::date from generate_series(seed_tmp.today() - 91, seed_tmp.today(), interval '1 day') g loop
    dom := extract(day from d)::int;
    dow := extract(dow from d)::int;
    mo := extract(month from d)::int;

    -- Monthly incomes & transfers
    if dom = 1 then
      perform seed_tmp.add('income', 30000, d, 'Lakshmi', 'Bank (UPI)', 'Salary', p_method => 'bank_transfer');
      perform seed_tmp.add('income', 35000, d, 'Arun', 'Bank (UPI)', 'Salary', p_method => 'bank_transfer');
    elsif dom = 2 then
      perform seed_tmp.add('transfer', 15000, d, 'Arun', 'Bank (UPI)', null, 'Lakshmi', 'Bank (UPI)', p_note => 'Household share');
      perform seed_tmp.add('expense', 5000, d, 'Arun', 'Bank (UPI)', 'Savings/Investment', p_note => 'Monthly SIP');
    elsif dom = 3 then
      perform seed_tmp.add('transfer', 5000, d, 'Lakshmi', 'Bank (UPI)', null, 'Lakshmi', 'Cash', p_method => 'cash', p_note => 'ATM withdrawal');
    elsif dom = 5 then
      perform seed_tmp.add('income', 9000, d, 'Lakshmi', 'Bank (UPI)', 'Rent', p_method => 'bank_transfer', p_note => 'Flat rent');
      perform seed_tmp.add('expense', 18500, d, 'Lakshmi', 'Bank (UPI)', 'Home loan EMI', p_method => 'bank_transfer');
    elsif dom = 6 then
      perform seed_tmp.add('expense', 1500, d, 'Lakshmi', 'Bank (UPI)', 'Maintenance');
    elsif dom = 7 then
      perform seed_tmp.add('expense', 2100, d, 'Lakshmi', 'Bank (UPI)', 'Gold loan', p_note => 'Monthly interest');
    elsif dom = 8 then
      perform seed_tmp.add('expense', 999, d, 'Lakshmi', 'Bank (UPI)', 'WiFi');
    elsif dom = 10 then
      perform seed_tmp.add('expense', 2499, d, 'Arun', 'Bank (UPI)', 'Other EMI', p_note => 'Phone EMI');
      if mo % 3 = 0 then
        perform seed_tmp.add('expense', 12000, d, 'Lakshmi', 'Bank (UPI)', 'Education fees', p_note => 'Priya college fees');
      end if;
    elsif dom = 12 then
      perform seed_tmp.add('expense', seed_tmp.rnd(880, 940), d, 'Lakshmi', 'Bank (UPI)', 'Gas');
    elsif dom = 15 and mo % 2 = 1 then
      perform seed_tmp.add('expense', seed_tmp.rnd(1400, 2600), d, 'Lakshmi', 'Bank (UPI)', 'Electricity');
    elsif dom = 18 then
      perform seed_tmp.add('income', seed_tmp.rnd(5, 18) * 1000, d, 'Ravi', 'Bank (UPI)', 'Business/Freelance', p_method => 'bank_transfer');
    elsif dom = 20 then
      perform seed_tmp.add('transfer', 4000, d, 'Ravi', 'Bank (UPI)', null, 'Lakshmi', 'Bank (UPI)', p_note => 'Household share');
    elsif dom = 28 then
      perform seed_tmp.add('income', seed_tmp.rnd(150, 400), d, 'Lakshmi', 'Bank (UPI)', 'Interest', p_method => 'bank_transfer');
    end if;
    if dom in (4, 14, 24) then
      who := members[seed_tmp.rnd(1, 3)];
      perform seed_tmp.add('expense', (array[199, 249, 299])[seed_tmp.rnd(1, 3)], d, who, 'Bank (UPI)', 'Mobile recharge');
    end if;

    -- Weekly pocket money (a transfer, never an expense)
    if dow = 0 then
      perform seed_tmp.add('transfer', 500, d, 'Lakshmi', 'Bank (UPI)', null, 'Priya', 'Cash', p_method => 'cash', p_note => 'Pocket money');
    end if;

    -- Everyday spending
    if random() < 0.8 then
      perform seed_tmp.add('expense', seed_tmp.rnd(60, 250), d, 'Lakshmi', 'Cash', 'Vegetables & Milk', p_method => 'cash');
    end if;
    if random() < 0.33 then
      perform seed_tmp.add('expense', seed_tmp.rnd(400, 2200), d, 'Lakshmi', 'Bank (UPI)', 'Grocery');
    end if;
    if random() < (case when dow in (0, 6) then 0.4 else 0.12 end) then
      who := members[seed_tmp.rnd(1, 3)];
      perform seed_tmp.add('expense', seed_tmp.rnd(250, 1200), d, who, 'Bank (UPI)', 'Food outside');
    end if;
    if random() < 0.3 then
      who := members[seed_tmp.rnd(1, 3)];
      perform seed_tmp.add('expense', seed_tmp.rnd(20, 120), d, who, 'Bank (UPI)', 'Snacks & Tea');
    end if;
    if random() < 0.15 then
      perform seed_tmp.add('expense', seed_tmp.rnd(500, 1200), d, 'Arun', 'Bank (UPI)', 'Petrol');
    end if;
    if random() < 0.1 then
      perform seed_tmp.add('expense', seed_tmp.rnd(300, 900), d, 'Ravi', 'Bank (UPI)', 'Petrol');
    end if;
    if random() < 0.45 then
      perform seed_tmp.add('expense', seed_tmp.rnd(20, 120), d, 'Priya', 'Cash', 'Snacks & Tea', p_method => 'cash');
    end if;
    if random() < 0.4 then
      perform seed_tmp.add('expense', seed_tmp.rnd(15, 60), d, 'Priya', 'Cash', 'Auto/Bus', p_method => 'cash');
    end if;
    if random() < 0.08 then
      who := members[seed_tmp.rnd(1, 3)];
      perform seed_tmp.add('expense', seed_tmp.rnd(300, 2500), d, who, 'Bank (UPI)', 'Online orders');
    end if;
    if random() < 0.03 then
      perform seed_tmp.add('expense', seed_tmp.rnd(800, 4000), d, 'Lakshmi', 'Bank (UPI)', 'Shopping – Clothes');
    end if;
    if random() < 0.03 then
      perform seed_tmp.add('expense', seed_tmp.rnd(200, 1800), d, 'Lakshmi', 'Bank (UPI)', 'Medical');
    end if;
    if random() < 0.02 then
      perform seed_tmp.add('expense', seed_tmp.rnd(500, 3000), d, 'Lakshmi', 'Bank (UPI)', 'Functions & Gifts');
    end if;
    if random() < 0.05 then
      perform seed_tmp.add('expense', seed_tmp.rnd(50, 500), d, 'Lakshmi', 'Cash', 'Temple & Donations', p_method => 'cash');
    end if;
    if random() < 0.03 then
      perform seed_tmp.add('expense', seed_tmp.rnd(100, 600), d, 'Priya', 'Cash', 'Books & stationery', p_method => 'cash');
    end if;
    if random() < 0.02 then
      perform seed_tmp.add('expense', seed_tmp.rnd(300, 2000), d, 'Ravi', 'Bank (UPI)', 'Repairs');
    end if;
  end loop;

  -- A couple of soft-deleted rows (to exercise "excluded from totals" + undo)
  update public.transactions set deleted_at = now()
  where id in (select id from public.transactions where kind = 'expense' order by occurred_on desc, id limit 2);
end $$;

-- =============================================================================
-- PHASE 2/3 SEED (fake): loans, bills, assets, gold rates, balance checks, budgets, goals.
-- Builds on the Phase 1 history above: its Home loan EMI / Gold loan / Phone EMI / WiFi /
-- Electricity / Maintenance payments become debt- and bill-linked transactions (with
-- principal/interest splits). The home-loan EMI is set to the real 20-year amortised EMI.
-- =============================================================================
do $$
declare
  hid uuid;
  lak uuid;
  lak_bank uuid;
  arun_bank uuid;
  c_rent uuid;
  a_flat uuid; a_chain uuid; a_bangles uuid; a_fd uuid;
  d_home uuid; d_gold uuid; d_phone uuid; d_friend uuid;
  b_eb uuid; b_wifi uuid; b_home uuid; b_gold uuid; b_phone uuid; b_maint uuid;
  emi_home bigint;
  r record;
  o bigint;
  v_int bigint;
  nd date;
  k int;
  e bigint;
  m0 date := date_trunc('month', seed_tmp.today())::date;
begin
  select id into hid from public.households where name = 'Example Family';
  select m.id into lak from public.members m where m.household_id = hid and m.display_name = 'Lakshmi';
  select w.id into lak_bank from public.wallets w where w.member_id = lak and w.name = 'Bank (UPI)';
  select w.id into arun_bank from public.wallets w
    join public.members m on m.id = w.member_id where m.display_name = 'Arun' and w.name = 'Bank (UPI)';
  select id into c_rent from public.categories where household_id = hid and kind = 'income' and name = 'Rent';

  -- Gold rates (Rs/g in minor units): 22k 7,200 / 24k 7,855
  update public.household_settings
     set gold_rate_22k_minor_per_g = 720000, gold_rate_24k_minor_per_g = 785500,
         gold_rate_updated_on = seed_tmp.today()
   where household_id = hid;

  -- Assets: rented 2BHK flat, 8 sovereigns of gold (chain pledged), savings
  insert into public.assets (household_id, kind, name, value_minor, status, rent_category_id)
  values (hid, 'property', '2BHK flat (rented)', 450000000, 'held', c_rent) returning id into a_flat;
  insert into public.assets (household_id, kind, name, gold_grams, gold_purity, status)
  values (hid, 'gold', 'Gold chain (5 sovereign)', 40, 22, 'pledged') returning id into a_chain;
  insert into public.assets (household_id, kind, name, gold_grams, gold_purity, status)
  values (hid, 'gold', 'Gold bangles (3 sovereign)', 24, 22, 'held') returning id into a_bangles;
  insert into public.assets (household_id, kind, name, value_minor, status)
  values (hid, 'savings', 'Emergency fund (FD)', 15000000, 'held') returning id into a_fd;

  -- Six months of valuation history for the net-worth chart
  for k in 1..6 loop
    insert into public.asset_valuations (household_id, asset_id, valued_on, value_minor) values
      (hid, a_flat, (seed_tmp.today() - make_interval(months => k))::date,
         case when k <= 2 then 450000000 when k <= 4 then 440000000 else 430000000 end),
      (hid, a_chain, (seed_tmp.today() - make_interval(months => k))::date, 40 * (720000 - 4000 * k)),
      (hid, a_bangles, (seed_tmp.today() - make_interval(months => k))::date, 24 * (720000 - 4000 * k)),
      (hid, a_fd, (seed_tmp.today() - make_interval(months => k))::date, 15000000 - 500000 * k)
    on conflict (asset_id, valued_on) do nothing;
  end loop;

  -- Debts
  emi_home := round(250000000 * (0.085 / 12) * power(1 + 0.085 / 12, 240)
                    / (power(1 + 0.085 / 12, 240) - 1));
  insert into public.debts (household_id, kind, name, lender, principal_minor, interest_rate_bps,
                            emi_minor, tenure_months, start_on)
  values (hid, 'home_loan', 'Home loan', 'Example Bank', 250000000, 850, emi_home, 240, seed_tmp.today() - 400)
  returning id into d_home;
  insert into public.debts (household_id, kind, name, lender, principal_minor, interest_rate_bps,
                            emi_minor, start_on, due_on, auction_on, pledged_asset_id)
  values (hid, 'gold_loan', 'Gold loan - chain', 'Example Finance', 21000000, 1200, 210000,
          seed_tmp.today() - 320, seed_tmp.today() + 20, seed_tmp.today() + 45, a_chain)
  returning id into d_gold;
  insert into public.debts (household_id, kind, name, lender, principal_minor, interest_rate_bps,
                            emi_minor, tenure_months, start_on)
  values (hid, 'emi', 'Phone EMI', 'Example Bank', 2499 * 12 * 100, 0, 249900, 12, seed_tmp.today() - 92)
  returning id into d_phone;
  insert into public.debts (household_id, kind, name, lender, principal_minor, interest_rate_bps, start_on)
  values (hid, 'friend', 'Friend loan - Kumar', 'Kumar', 5000000, 0, seed_tmp.today() - 60)
  returning id into d_friend;

  -- Bills (next_due_on = next occurrence after today / after the payment already booked)
  insert into public.bills (household_id, name, category_id, amount_minor, is_amount_variable,
                            frequency, due_day, next_due_on, default_wallet_id)
  select hid, v.name, c.id, v.amt, v.var, v.freq::public.bill_frequency, v.due, seed_tmp.today(), lak_bank
  from (values
    ('EB bill (electricity)', 'Electricity', 200000, true,  'bimonthly', 15),
    ('WiFi',                  'WiFi',          99900, false, 'monthly',   8),
    ('Society maintenance',   'Maintenance',  150000, false, 'monthly',   6),
    ('Home loan EMI',         'Home loan EMI', emi_home, false, 'monthly', 5),
    ('Gold loan interest',    'Gold loan',    210000, false, 'monthly',   7),
    ('Phone EMI',             'Other EMI',    249900, false, 'monthly',  10)
  ) v(name, cat, amt, var, freq, due)
  join public.categories c on c.household_id = hid and c.kind = 'expense' and c.name = v.cat;

  for r in select b.id, b.name, b.frequency, b.due_day from public.bills b where b.household_id = hid loop
    nd := make_date(extract(year from seed_tmp.today())::int, extract(month from seed_tmp.today())::int,
                    least(r.due_day, extract(day from (m0 + interval '1 month - 1 day'))::int));
    while nd <= seed_tmp.today() or (r.frequency = 'bimonthly' and extract(month from nd)::int % 2 = 0) loop
      nd := private.next_due_on(nd, 'monthly', r.due_day);
    end loop;
    update public.bills set next_due_on = nd where id = r.id;
  end loop;
  select id into b_eb from public.bills where household_id = hid and name like 'EB bill%';
  select id into b_wifi from public.bills where household_id = hid and name = 'WiFi';
  select id into b_maint from public.bills where household_id = hid and name = 'Society maintenance';
  select id into b_home from public.bills where household_id = hid and name = 'Home loan EMI';
  select id into b_gold from public.bills where household_id = hid and name = 'Gold loan interest';
  select id into b_phone from public.bills where household_id = hid and name = 'Phone EMI';
  update public.bills set debt_id = d_home where id = b_home;
  update public.bills set debt_id = d_gold where id = b_gold;
  update public.bills set debt_id = d_phone where id = b_phone;

  -- Link the Phase 1 payments to their bills
  update public.transactions t set bill_id = b_eb from public.categories c
   where c.id = t.category_id and t.household_id = hid and c.name = 'Electricity' and t.deleted_at is null;
  update public.transactions t set bill_id = b_wifi from public.categories c
   where c.id = t.category_id and t.household_id = hid and c.name = 'WiFi' and t.deleted_at is null;
  update public.transactions t set bill_id = b_maint from public.categories c
   where c.id = t.category_id and t.household_id = hid and c.name = 'Maintenance' and t.deleted_at is null;

  -- Debt-linked payments with splits (past months), oldest first so interest follows the balance
  for r in select t.id from public.transactions t join public.categories c on c.id = t.category_id
            where t.household_id = hid and c.name = 'Home loan EMI' and t.deleted_at is null
            order by t.occurred_on loop
    select outstanding_minor into o from public.debts where id = d_home;
    v_int := round(o * 850 / 120000.0);
    update public.transactions set amount_minor = emi_home, debt_id = d_home, bill_id = b_home where id = r.id;
    insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
    values (hid, r.id, emi_home - v_int, v_int);
  end loop;
  for r in select t.id, t.amount_minor from public.transactions t join public.categories c on c.id = t.category_id
            where t.household_id = hid and c.name = 'Gold loan' and t.deleted_at is null loop
    update public.transactions set debt_id = d_gold, bill_id = b_gold where id = r.id;
    insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
    values (hid, r.id, 0, r.amount_minor);  -- interest-only
  end loop;
  for r in select t.id, t.amount_minor from public.transactions t join public.categories c on c.id = t.category_id
            where t.household_id = hid and c.name = 'Other EMI' and t.note = 'Phone EMI' and t.deleted_at is null loop
    update public.transactions set debt_id = d_phone, bill_id = b_phone where id = r.id;
    insert into public.debt_payment_splits (household_id, transaction_id, principal_minor, interest_minor)
    values (hid, r.id, r.amount_minor, 0);
  end loop;

  -- Friend loan: one part-payment through the RPC (acts as Lakshmi)
  perform set_config('request.jwt.claim.sub', (select user_id::text from public.members where id = lak), false);
  perform public.record_debt_payment(d_friend, 1000000, 1000000, 0, lak_bank, seed_tmp.today() - 20, 'Part repayment');

  -- Balance checks through the RPC: two clean ones, one with a Rs 300 gap on Arun's bank
  select balance_minor into e from public.wallet_balances(seed_tmp.today() - 30) where wallet_id = lak_bank;
  perform public.record_balance_check(lak_bank, seed_tmp.today() - 30, greatest(e, 0));
  select balance_minor into e from public.wallet_balances(seed_tmp.today() - 7) where wallet_id = lak_bank;
  perform public.record_balance_check(lak_bank, seed_tmp.today() - 7, greatest(e, 0));
  select balance_minor into e from public.wallet_balances(seed_tmp.today() - 10) where wallet_id = arun_bank;
  perform public.record_balance_check(arun_bank, seed_tmp.today() - 10, greatest(e - 30000, 0));
  perform set_config('request.jwt.claim.sub', '', false);

  -- Budgets: this month and last month
  insert into public.budgets (household_id, category_id, month, limit_minor)
  select hid, c.id, mm.m, v.lim * 100
  from (values ('Grocery', 15000), ('Vegetables & Milk', 5000), ('Food outside', 6000),
               ('Snacks & Tea', 2500), ('Petrol', 5000), ('Online orders', 3000),
               ('Shopping – Clothes', 3000), ('Electricity', 2500)) v(cat, lim)
  join public.categories c on c.household_id = hid and c.kind = 'expense' and c.name = v.cat
  cross join (values (m0), ((m0 - interval '1 month')::date)) mm(m);

  -- Goals
  insert into public.goals (household_id, name, target_minor, debt_id, target_on)
  values (hid, 'Close the gold loan', 21000000, d_gold, seed_tmp.today() + 270);
  insert into public.goals (household_id, name, target_minor, saved_minor, target_on)
  values (hid, 'Emergency fund (6 months)', 30000000, 15000000, seed_tmp.today() + 365);
end $$;

drop schema seed_tmp cascade;
