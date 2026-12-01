-- =============================================================================
-- Example Family: FAKE data for local dev, tests, screenshots, public demo.
-- Deterministic (setseed) and relative to today: ~3 months of history ending today.
-- Dev logins (DEV ONLY, never use these anywhere real): see backend/README.md
--   lakshmi@example.com (admin) / ravi@example.com / arun@example.com / priya@example.com
--   password: password123
-- =============================================================================

create schema seed_tmp;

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

  for d in select g::date from generate_series(current_date - 91, current_date, interval '1 day') g loop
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

drop schema seed_tmp cascade;

-- =============================================================================
-- PHASE 2 SEED (loans, bills, assets, budgets, goals) -- added by a later migration/agent.
-- Planned: home loan, one gold loan with auction date, phone EMI, rental property asset.
-- =============================================================================
