-- wallets, categories, transactions (+ currency lock). RLS + indexes in the same migration.
-- "Same household" is enforced by composite FKs (household_id, x_id) -> x(household_id, id),
-- which is declarative, cannot be bypassed, and is covered by the FK indexes below.

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  member_id uuid,  -- null = shared (e.g. "Home cash box")
  name text not null check (char_length(name) between 1 and 60),
  kind public.wallet_kind not null default 'bank',
  opening_balance_minor bigint not null default 0 check (opening_balance_minor >= 0),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, member_id) references public.members (household_id, id)
    on delete set null (member_id)
);
create index wallets_household_member_idx on public.wallets (household_id, member_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  kind public.category_kind not null,
  name text not null check (char_length(name) between 1 and 60),
  group_key text not null default 'other' check (group_key in (
    'home', 'food', 'transport', 'loans', 'education', 'personal', 'health',
    'functions', 'gold', 'savings', 'other')),
  icon text not null default 'tag',  -- lucide icon name
  sort_order int not null default 0,
  is_system boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  unique (household_id, kind, name)
);

-- member_preferences.default_wallet_id can only point at a wallet of the same household.
alter table public.member_preferences
  add foreign key (household_id, default_wallet_id) references public.wallets (household_id, id)
    on delete set null (default_wallet_id);
create index member_preferences_default_wallet_idx
  on public.member_preferences (household_id, default_wallet_id) where default_wallet_id is not null;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  kind public.txn_kind not null,
  amount_minor bigint not null check (amount_minor > 0),
  occurred_on date not null,
  wallet_id uuid not null,
  to_wallet_id uuid,
  category_id uuid,
  member_id uuid not null,
  payment_method public.payment_method not null default 'upi',
  note text check (char_length(note) <= 200),
  -- Phase 2 links; FKs are added by the loans/bills migrations.
  bill_id uuid,
  debt_id uuid,
  created_by uuid not null default private.current_member_id(private.my_household_id()),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'transfer') = (to_wallet_id is not null)),
  check ((kind = 'transfer') = (category_id is null)),
  check (to_wallet_id is null or to_wallet_id <> wallet_id),
  foreign key (household_id, wallet_id) references public.wallets (household_id, id),
  foreign key (household_id, to_wallet_id) references public.wallets (household_id, id),
  foreign key (household_id, category_id) references public.categories (household_id, id),
  foreign key (household_id, member_id) references public.members (household_id, id),
  foreign key (household_id, created_by) references public.members (household_id, id)
);

-- Indexes match screens (ARCHITECTURE §7.2). `id desc` makes keyset pagination
-- (occurred_on, id) a pure index range scan.
create index transactions_household_date_idx
  on public.transactions (household_id, occurred_on desc, id desc) where deleted_at is null;
create index transactions_household_category_idx on public.transactions (household_id, category_id);
create index transactions_household_member_idx on public.transactions (household_id, member_id);
-- FK coverage
create index transactions_household_wallet_idx on public.transactions (household_id, wallet_id);
create index transactions_household_to_wallet_idx
  on public.transactions (household_id, to_wallet_id) where to_wallet_id is not null;
create index transactions_household_created_by_idx on public.transactions (household_id, created_by);

-- Fill member_id (wallet owner) and created_by (caller) when omitted; check category kind.
create or replace function private.transactions_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cat_kind public.category_kind;
begin
  if new.created_by is null then
    new.created_by := private.current_member_id(new.household_id);
  end if;
  if new.member_id is null then
    select w.member_id into new.member_id from public.wallets w
      where w.id = new.wallet_id and w.household_id = new.household_id;
    new.member_id := coalesce(new.member_id, new.created_by);
  end if;
  if new.category_id is not null and new.kind <> 'transfer' then
    select c.kind into cat_kind from public.categories c
      where c.id = new.category_id and c.household_id = new.household_id;
    if cat_kind::text is distinct from new.kind::text then
      raise exception 'category kind (%) does not match transaction kind (%)', cat_kind, new.kind;
    end if;
  end if;
  return new;
end;
$$;
create trigger transactions_defaults before insert or update on public.transactions
  for each row execute function private.transactions_defaults();

-- Currency lock: no changes once any transaction (even soft-deleted) exists.
create or replace function private.households_currency_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.currency_code is distinct from old.currency_code
     and exists (select 1 from public.transactions t where t.household_id = old.id) then
    raise exception 'currency cannot be changed after transactions exist';
  end if;
  return new;
end;
$$;
create trigger households_currency_lock before update of currency_code on public.households
  for each row execute function private.households_currency_lock();

create trigger wallets_updated before update on public.wallets
  for each row execute function private.set_updated_at();
create trigger categories_updated before update on public.categories
  for each row execute function private.set_updated_at();
create trigger transactions_updated before update on public.transactions
  for each row execute function private.set_updated_at();

-- RLS: any household member reads/writes (soft delete via update).
alter table public.wallets enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

create policy wallets_all on public.wallets for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy categories_all on public.categories for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy transactions_all on public.transactions for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));

revoke all on public.wallets, public.categories, public.transactions from anon;
