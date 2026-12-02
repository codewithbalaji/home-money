-- bills, wallet_balance_checks, budgets, goals, push_tokens, notification_log. RLS + indexes inline.

-- ---------------------------------------------------------------------------
-- bills (recurring)
-- ---------------------------------------------------------------------------
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category_id uuid not null,
  amount_minor bigint not null check (amount_minor >= 0),  -- expected; actual may differ
  is_amount_variable boolean not null default false,
  frequency public.bill_frequency not null,
  due_day smallint not null check (due_day between 1 and 31),
  next_due_on date not null,
  default_wallet_id uuid,
  debt_id uuid,
  remind_days_before smallint not null default 3 check (remind_days_before between 0 and 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, category_id) references public.categories (household_id, id),
  foreign key (household_id, default_wallet_id) references public.wallets (household_id, id)
    on delete set null (default_wallet_id),
  foreign key (household_id, debt_id) references public.debts (household_id, id)
    on delete set null (debt_id)
);
create index bills_household_due_idx on public.bills (household_id, next_due_on) where is_active;
create index bills_category_idx on public.bills (household_id, category_id);
create index bills_wallet_idx on public.bills (household_id, default_wallet_id)
  where default_wallet_id is not null;
create index bills_debt_idx on public.bills (household_id, debt_id) where debt_id is not null;

alter table public.transactions
  add constraint transactions_bill_fkey
  foreign key (household_id, bill_id) references public.bills (household_id, id)
    on delete set null (bill_id);
create index transactions_household_bill_idx on public.transactions (household_id, bill_id)
  where bill_id is not null;

-- ---------------------------------------------------------------------------
-- wallet_balance_checks
-- ---------------------------------------------------------------------------
create table public.wallet_balance_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  wallet_id uuid not null,
  checked_on date not null,
  actual_minor bigint not null check (actual_minor >= 0),
  expected_minor bigint not null,  -- wallet_balances(checked_on) snapshot (may be negative)
  resolution public.balance_check_resolution not null default 'none',
  adjustment_transaction_id uuid,  -- the "Unlogged spend" expense created by adjust_balance_check
  created_by uuid not null default private.current_member_id(private.my_household_id()),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, wallet_id) references public.wallets (household_id, id),
  foreign key (household_id, created_by) references public.members (household_id, id),
  foreign key (household_id, adjustment_transaction_id) references public.transactions (household_id, id)
    on delete set null (adjustment_transaction_id)
);
create index wallet_balance_checks_household_date_idx
  on public.wallet_balance_checks (household_id, checked_on desc);
create index wallet_balance_checks_wallet_idx
  on public.wallet_balance_checks (household_id, wallet_id, checked_on desc);
create index wallet_balance_checks_created_by_idx
  on public.wallet_balance_checks (household_id, created_by);
create index wallet_balance_checks_adjustment_idx
  on public.wallet_balance_checks (household_id, adjustment_transaction_id)
  where adjustment_transaction_id is not null;

-- ---------------------------------------------------------------------------
-- budgets (one limit per category per month; month = first day of the month)
-- ---------------------------------------------------------------------------
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  category_id uuid not null,
  month date not null check (extract(day from month) = 1),
  limit_minor bigint not null check (limit_minor > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, category_id, month),
  foreign key (household_id, category_id) references public.categories (household_id, id)
);
create index budgets_household_month_idx on public.budgets (household_id, month);

-- ---------------------------------------------------------------------------
-- goals
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  target_minor bigint not null check (target_minor > 0),
  target_on date,
  debt_id uuid,  -- goal = close this debt (progress comes from the debt)
  saved_minor bigint not null default 0 check (saved_minor >= 0),
  status public.goal_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id),
  foreign key (household_id, debt_id) references public.debts (household_id, id)
    on delete set null (debt_id)
);
create index goals_household_status_idx on public.goals (household_id, status);
create index goals_debt_idx on public.goals (household_id, debt_id) where debt_id is not null;

-- ---------------------------------------------------------------------------
-- push_tokens: a member sees and manages only their own tokens.
-- ---------------------------------------------------------------------------
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id()
    references public.households (id) on delete cascade,
  member_id uuid not null default private.current_member_id(private.my_household_id()),
  expo_token text not null unique check (char_length(expo_token) between 10 and 200),
  platform text not null default 'android' check (platform in ('android', 'ios', 'web')),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (household_id, member_id) references public.members (household_id, id) on delete cascade
);
create index push_tokens_member_idx on public.push_tokens (household_id, member_id);

-- Take over a token (device re-used by another member) or refresh last_seen_at.
create or replace function public.register_push_token(p_expo_token text, p_platform text default 'android')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  hid uuid := (select private.my_household_id());
  mid uuid;
  tid uuid;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if hid is null then raise exception 'not_in_household'; end if;
  mid := private.current_member_id(hid);
  if coalesce(trim(p_expo_token), '') = '' or p_platform not in ('android', 'ios', 'web') then
    raise exception 'invalid_argument';
  end if;
  insert into public.push_tokens (household_id, member_id, expo_token, platform)
  values (hid, mid, trim(p_expo_token), p_platform)
  on conflict (expo_token) do update
    set household_id = excluded.household_id, member_id = excluded.member_id,
        platform = excluded.platform, last_seen_at = now()
  returning id into tid;
  return tid;
end;
$$;

-- ---------------------------------------------------------------------------
-- notification_log: written by the reminder job (service role); dedupes sent reminders.
-- ref_id null = household-level kinds (daily nudge, monthly summary).
-- ---------------------------------------------------------------------------
create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null,
  kind public.notification_kind not null,
  ref_id uuid,
  for_date date not null,
  sent_at timestamptz not null default now(),
  foreign key (household_id, member_id) references public.members (household_id, id) on delete cascade,
  unique nulls not distinct (member_id, kind, ref_id, for_date)
);
create index notification_log_household_member_idx on public.notification_log (household_id, member_id);
create index notification_log_sent_idx on public.notification_log (for_date);

-- updated_at
create trigger bills_updated before update on public.bills
  for each row execute function private.set_updated_at();
create trigger wallet_balance_checks_updated before update on public.wallet_balance_checks
  for each row execute function private.set_updated_at();
create trigger budgets_updated before update on public.budgets
  for each row execute function private.set_updated_at();
create trigger goals_updated before update on public.goals
  for each row execute function private.set_updated_at();
create trigger push_tokens_updated before update on public.push_tokens
  for each row execute function private.set_updated_at();

-- RLS
alter table public.bills enable row level security;
alter table public.wallet_balance_checks enable row level security;
alter table public.budgets enable row level security;
alter table public.goals enable row level security;
alter table public.push_tokens enable row level security;
alter table public.notification_log enable row level security;

create policy bills_all on public.bills for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy wallet_balance_checks_all on public.wallet_balance_checks for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy budgets_all on public.budgets for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy goals_all on public.goals for all to authenticated
  using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));

create policy push_tokens_all on public.push_tokens for all to authenticated
  using (household_id = (select private.my_household_id())
         and member_id = private.current_member_id(household_id))
  with check (household_id = (select private.my_household_id())
              and member_id = private.current_member_id(household_id));

-- Read-only for members (own rows); only the service role writes.
create policy notification_log_select on public.notification_log for select to authenticated
  using (household_id = (select private.my_household_id())
         and member_id = private.current_member_id(household_id));
revoke insert, update, delete on public.notification_log from authenticated;

revoke all on public.bills, public.wallet_balance_checks, public.budgets, public.goals,
  public.push_tokens, public.notification_log from anon;
revoke execute on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
