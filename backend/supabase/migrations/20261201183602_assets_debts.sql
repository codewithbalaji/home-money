-- assets, asset_valuations, debts, debt_payment_splits (+ maintenance triggers).
-- RLS: any household member (DATA_MODEL §4). Same-household integrity via composite FKs.
-- Stable error codes raised by triggers (mapped by backend/src/api/errors.ts):
--   split_sum_mismatch, split_requires_debt, principal_exceeds_outstanding, debt_change_blocked

-- transactions becomes the target of composite FKs from debt_payment_splits.
alter table public.transactions add constraint transactions_household_id_id_key unique (household_id, id);

-- Today's date in the household timezone (SQL twin of the TS household-date helpers).
create or replace function private.today_in(hid uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone h.timezone)::date from public.households h where h.id = hid;
$$;

-- ---------------------------------------------------------------------------
-- assets
-- ---------------------------------------------------------------------------
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  kind public.asset_kind not null,
  name text not null check (char_length(name) between 1 and 80),
  -- gold: when 0 on insert it is computed from grams x the household gold rate.
  value_minor bigint not null default 0 check (value_minor >= 0),
  gold_grams numeric(8, 3) check (gold_grams > 0),
  gold_purity smallint check (gold_purity in (22, 24)),
  status public.asset_status not null default 'held',
  rent_category_id uuid,
  valued_on date not null default coalesce(private.today_in(private.my_household_id()), current_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  check (kind <> 'gold' or (gold_grams is not null and gold_purity is not null)),
  foreign key (household_id, rent_category_id) references public.categories (household_id, id)
    on delete set null (rent_category_id)
);
create index assets_household_idx on public.assets (household_id, kind);
create index assets_rent_category_idx on public.assets (household_id, rent_category_id)
  where rent_category_id is not null;

create table public.asset_valuations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  asset_id uuid not null,
  valued_on date not null,
  value_minor bigint not null check (value_minor >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (asset_id, valued_on),
  foreign key (household_id, asset_id) references public.assets (household_id, id) on delete cascade
);
create index asset_valuations_household_asset_idx
  on public.asset_valuations (household_id, asset_id, valued_on desc);

-- Gold value default: grams x rate for the purity (minor units per gram), rounded half away from 0.
create or replace function private.gold_value_minor(hid uuid, grams numeric, purity smallint)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(round(grams * case purity when 22 then hs.gold_rate_22k_minor_per_g
                                                 else hs.gold_rate_24k_minor_per_g end), 0)::bigint
  from public.household_settings hs where hs.household_id = hid;
$$;

create or replace function private.assets_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.kind = 'gold' and new.value_minor = 0 then
    new.value_minor := coalesce(private.gold_value_minor(new.household_id, new.gold_grams, new.gold_purity), 0);
  end if;
  if tg_op = 'UPDATE' and new.value_minor is distinct from old.value_minor
     and new.valued_on is not distinct from old.valued_on then
    new.valued_on := coalesce(private.today_in(new.household_id), current_date);  -- a value change is dated today unless the caller dates it
  end if;
  return new;
end;
$$;
create trigger assets_before_write before insert or update on public.assets
  for each row execute function private.assets_before_write();

-- History for the net-worth chart: one row per (asset, date); sold assets are valued at 0.
create or replace function private.assets_record_valuation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.asset_valuations (household_id, asset_id, valued_on, value_minor)
  values (new.household_id, new.id, new.valued_on,
          case when new.status = 'sold' then 0 else new.value_minor end)
  on conflict (asset_id, valued_on) do update set value_minor = excluded.value_minor;
  return new;
end;
$$;
create trigger assets_record_valuation after insert or update of value_minor, valued_on, status
  on public.assets for each row execute function private.assets_record_valuation();

-- ---------------------------------------------------------------------------
-- debts
-- ---------------------------------------------------------------------------
create table public.debts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  kind public.debt_kind not null,
  name text not null check (char_length(name) between 1 and 80),
  lender text check (char_length(lender) <= 80),
  principal_minor bigint not null check (principal_minor > 0),
  -- Maintained by triggers from payment splits (+ manual edits). 0 on insert = "same as principal".
  outstanding_minor bigint not null default 0 check (outstanding_minor >= 0),
  interest_rate_bps integer check (interest_rate_bps between 0 and 10000000),
  emi_minor bigint check (emi_minor > 0),
  tenure_months integer check (tenure_months between 1 and 1200),
  start_on date not null default coalesce(private.today_in(private.my_household_id()), current_date),
  due_on date,
  auction_on date,
  pledged_asset_id uuid,
  status public.debt_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, pledged_asset_id) references public.assets (household_id, id)
    on delete set null (pledged_asset_id)
);
create index debts_household_status_idx on public.debts (household_id, status);
create index debts_pledged_asset_idx on public.debts (household_id, pledged_asset_id)
  where pledged_asset_id is not null;

create or replace function private.debts_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.outstanding_minor = 0 and new.status = 'active' then
      new.outstanding_minor := new.principal_minor;
    end if;
  else
    -- auto close at 0, reopen when the balance comes back (e.g. a deleted payment is restored)
    if new.outstanding_minor is distinct from old.outstanding_minor then
      if new.outstanding_minor = 0 and new.status = 'active' then
        new.status := 'closed';
      elsif new.outstanding_minor > 0 and new.status = 'closed' and new.status = old.status then
        new.status := 'active';
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger debts_before_write before insert or update on public.debts
  for each row execute function private.debts_before_write();

-- ---------------------------------------------------------------------------
-- debt_payment_splits: one row per debt-linked payment transaction.
-- ---------------------------------------------------------------------------
create table public.debt_payment_splits (
  transaction_id uuid primary key,
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  principal_minor bigint not null check (principal_minor >= 0),
  interest_minor bigint not null check (interest_minor >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, transaction_id) references public.transactions (household_id, id)
    on delete cascade
);
create index debt_payment_splits_household_idx on public.debt_payment_splits (household_id);

-- transactions -> debts (composite, same household). No cascade: close a debt, don't delete it.
alter table public.transactions
  add constraint transactions_debt_fkey
  foreign key (household_id, debt_id) references public.debts (household_id, id);
create index transactions_household_debt_idx on public.transactions (household_id, debt_id)
  where debt_id is not null;

-- Apply a principal delta to a debt's outstanding (positive delta = payment undone).
create or replace function private.debt_adjust_outstanding(p_debt uuid, p_delta bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cur bigint;
begin
  if p_delta = 0 then return; end if;
  select d.outstanding_minor into cur from public.debts d where d.id = p_debt for update;
  if not found then return; end if;
  if cur + p_delta < 0 then
    raise exception 'principal_exceeds_outstanding';
  end if;
  update public.debts set outstanding_minor = cur + p_delta where id = p_debt;
end;
$$;

-- Sum check (deferred, so the transaction row and its split can be written in any order).
create or replace function private.split_check_sum()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
  s record;
begin
  if tg_table_name = 'debt_payment_splits' then
    select * into s from public.debt_payment_splits where transaction_id = new.transaction_id;
    if not found then return null; end if;
    select tx.amount_minor, tx.debt_id, tx.kind into t from public.transactions tx
      where tx.id = s.transaction_id;
  else
    select * into s from public.debt_payment_splits where transaction_id = new.id;
    if not found then return null; end if;
    t := new;
  end if;
  if t.debt_id is null or t.kind <> 'expense' then
    raise exception 'split_requires_debt';
  end if;
  if s.principal_minor + s.interest_minor <> t.amount_minor then
    raise exception 'split_sum_mismatch';
  end if;
  return null;
end;
$$;
create constraint trigger debt_payment_splits_sum
  after insert or update on public.debt_payment_splits
  deferrable initially deferred for each row execute function private.split_check_sum();
create constraint trigger transactions_split_sum
  after update of amount_minor, debt_id, kind on public.transactions
  deferrable initially deferred for each row execute function private.split_check_sum();

-- Outstanding maintenance from splits. A split counts only while its parent transaction is live.
create or replace function private.splits_maintain_outstanding()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tx record;
begin
  if tg_op = 'DELETE' then
    select t.debt_id, t.deleted_at into tx from public.transactions t where t.id = old.transaction_id;
    -- parent already gone (cascade) -> handled by transactions_before_delete
    if found and tx.deleted_at is null and tx.debt_id is not null then
      perform private.debt_adjust_outstanding(tx.debt_id, old.principal_minor);
    end if;
    return old;
  end if;
  select t.debt_id, t.deleted_at into tx from public.transactions t where t.id = new.transaction_id;
  if not found or tx.deleted_at is not null or tx.debt_id is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    perform private.debt_adjust_outstanding(tx.debt_id, -new.principal_minor);
  else
    perform private.debt_adjust_outstanding(tx.debt_id, old.principal_minor - new.principal_minor);
  end if;
  return new;
end;
$$;
create trigger debt_payment_splits_maintain after insert or update of principal_minor or delete
  on public.debt_payment_splits for each row execute function private.splits_maintain_outstanding();

-- Parent transaction lifecycle: soft delete / restore / hard delete / debt relink.
create or replace function private.transactions_split_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sp public.debt_payment_splits;
begin
  if tg_op = 'DELETE' then
    select * into sp from public.debt_payment_splits where transaction_id = old.id;
    -- skip when the whole household is being deleted (cascade)
    if found and old.deleted_at is null and old.debt_id is not null
       and exists (select 1 from public.households h where h.id = old.household_id) then
      perform private.debt_adjust_outstanding(old.debt_id, sp.principal_minor);
    end if;
    return old;
  end if;
  select * into sp from public.debt_payment_splits where transaction_id = new.id;
  if not found then return new; end if;
  if tg_when = 'BEFORE' then
    if new.debt_id is distinct from old.debt_id then
      raise exception 'debt_change_blocked';
    end if;
    return new;
  end if;
  -- AFTER UPDATE OF deleted_at
  if old.deleted_at is null and new.deleted_at is not null then
    perform private.debt_adjust_outstanding(new.debt_id, sp.principal_minor);
  elsif old.deleted_at is not null and new.deleted_at is null then
    perform private.debt_adjust_outstanding(new.debt_id, -sp.principal_minor);
  end if;
  return new;
end;
$$;
create trigger transactions_split_relink before update of debt_id on public.transactions
  for each row execute function private.transactions_split_lifecycle();
create trigger transactions_split_softdelete after update of deleted_at on public.transactions
  for each row execute function private.transactions_split_lifecycle();
create trigger transactions_split_harddelete before delete on public.transactions
  for each row execute function private.transactions_split_lifecycle();

-- updated_at
create trigger assets_updated before update on public.assets
  for each row execute function private.set_updated_at();
create trigger asset_valuations_updated before update on public.asset_valuations
  for each row execute function private.set_updated_at();
create trigger debts_updated before update on public.debts
  for each row execute function private.set_updated_at();
create trigger debt_payment_splits_updated before update on public.debt_payment_splits
  for each row execute function private.set_updated_at();

-- RLS
alter table public.assets enable row level security;
alter table public.asset_valuations enable row level security;
alter table public.debts enable row level security;
alter table public.debt_payment_splits enable row level security;

create policy assets_all on public.assets for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy asset_valuations_all on public.asset_valuations for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy debts_all on public.debts for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy debt_payment_splits_all on public.debt_payment_splits for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));

revoke all on public.assets, public.asset_valuations, public.debts, public.debt_payment_splits from anon;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
