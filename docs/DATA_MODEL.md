# Data Model — Home Money

Postgres (Supabase). All amounts are `bigint` **minor units** of the household currency (paise for INR, cents for USD) in columns named `*_minor`. All tables have `id uuid pk default gen_random_uuid()`, `created_at timestamptz default now()`, `updated_at timestamptz` (trigger), and `household_id` (except `households`).

## 1. Entity overview

```
households ─┬─< members >── auth.users
            ├─< invites
            ├─< wallets (optionally owned by a member)
            ├─< categories
            ├─< transactions >── wallet, to_wallet, category, member, bill?, debt?
            │        └─1 debt_payment_splits (principal/interest)
            ├─< bills (recurring)  ── debt?
            ├─< debts ── pledged asset?
            ├─< assets
            ├─< budgets ── category
            ├─< goals ── debt?
            ├─< push_tokens ── member
            ├─< notification_log ── member (reminder dedupe)
            └─< wallet_balance_checks ── wallet
```

## 2. Tables

### households
| Column | Type | Notes |
|---|---|---|
| name | text | "Our Home" |
| country_code | char(2) | ISO 3166-1, default `'IN'` |
| currency_code | char(3) | ISO 4217, default `'INR'` — locked once transactions exist |
| timezone | text | IANA, default `'Asia/Kolkata'` |
| locale | text | BCP 47, default `'en-IN'` (default for new members) |
| fy_start_month | smallint 1–12 | default `4` (April, India) |
| week_start | smallint 0–6 | default `1` (Monday) |
| cycle_start_day | smallint 1–28 | default `1`; "month" for `cashflow_series` starts this day (e.g. salary day) |
| deletion_requested_at | timestamptz null | set by `request_household_deletion`; data is purged 7 days later (§7). Cleared by `cancel_household_deletion` |

All household-level settings are defined in [SETTINGS.md](SETTINGS.md).

### members
| Column | Type | Notes |
|---|---|---|
| household_id | uuid fk | |
| user_id | uuid fk auth.users, **nullable**, unique | null = managed member (no login) |
| display_name | text | "Amma", "Appa" |
| role | enum `member_role` (`admin`, `member`) | |
| color | text | token name |
| avatar_emoji | text | optional |
| is_active | bool | default true |

Triggers: `members_guard` (household_id immutable; user_id immutable *except* the FK action `on delete set null` when the auth user is deleted; only admins change role/is_active) and `members_last_admin_guard` (the last active admin cannot be demoted, deactivated or deleted: error `last_admin`). Deleting an auth user keeps the member row as a managed (login-less) member: the data stays with the household.

### invites
| Column | Type | Notes |
|---|---|---|
| code | text unique | 6 chars, no ambiguous letters |
| expires_at | timestamptz | default now() + 7 days |
| created_by | uuid fk members | |
| used_by | uuid fk members null | single-use |

### wallets
| Column | Type | Notes |
|---|---|---|
| member_id | uuid fk null | null = shared (e.g. "Home cash box") |
| name | text | "Mom – Cash" |
| kind | enum `wallet_kind` (`cash`, `bank`, `card`, `other`) | UPI uses `bank` |
| opening_balance_minor | bigint ≥ 0 | |
| is_archived | bool | |

### categories
| Column | Type | Notes |
|---|---|---|
| kind | enum `category_kind` (`income`, `expense`) | |
| name | text | |
| group_key | text | `home`, `food`, `transport`, `loans`, `education`, `personal`, `health`, `functions`, `gold`, `savings`, `other` |
| icon | text | lucide icon name |
| sort_order | int | |
| is_system | bool | seeded defaults; can be hidden not deleted |
| is_archived | bool | |

**Default expense categories:** Grocery, Vegetables & Milk, Food outside, Snacks & Tea, Electricity, Gas, Water, WiFi, Mobile recharge, Maintenance, Petrol, Auto/Bus, Home loan EMI, Gold loan, Other EMI, Education fees, Books & stationery, Shopping – Clothes, Shopping – Beauty, Online orders, Medical, Functions & Gifts, Temple & Donations, Repairs, Gold purchase, Savings/Investment, Other.

**Default income categories:** Salary, Business/Freelance, Rent, Interest, Gift received, Other.

### transactions
| Column | Type | Notes |
|---|---|---|
| kind | enum `txn_kind` (`income`, `expense`, `transfer`) | |
| amount_minor | bigint `> 0` | |
| occurred_on | date | date in the household timezone |
| wallet_id | uuid fk | source (expense/transfer) or destination (income) |
| to_wallet_id | uuid fk null | required iff `kind = 'transfer'`, ≠ wallet_id |
| category_id | uuid fk null | required for income/expense, null for transfer |
| member_id | uuid fk | who earned/spent (defaults to wallet owner) |
| payment_method | enum (`upi`, `cash`, `card`, `bank_transfer`, `other`) | |
| note | text ≤ 200 | searched by `listTransactions({ q })` with `ilike '%q%'` (wildcards escaped); no trigram index: ~50 ms worst case on 100k rows (`92_perf_search`) |
| bill_id | uuid fk null | set when paid from a bill |
| debt_id | uuid fk null | set for loan/EMI payments |
| created_by | uuid fk members | |
| deleted_at | timestamptz null | soft delete |

Constraints: `check ((kind='transfer') = (to_wallet_id is not null))`, `check ((kind='transfer') = (category_id is null))`.
Indexes: `(household_id, occurred_on desc) where deleted_at is null`, `(household_id, category_id)`, `(household_id, member_id)`.

### debt_payment_splits
| Column | Type | Notes |
|---|---|---|
| transaction_id | uuid pk/fk | |
| principal_minor | bigint ≥ 0 | |
| interest_minor | bigint ≥ 0 | |
Sum must equal transaction amount (trigger).

### bills (recurring)
| Column | Type | Notes |
|---|---|---|
| name | text | "EB bill" |
| category_id | uuid fk | |
| amount_minor | bigint | expected; actual may differ |
| is_amount_variable | bool | EB varies |
| frequency | enum (`monthly`, `bimonthly`, `quarterly`, `yearly`, `once`) | |
| due_day | smallint 1–31 | |
| next_due_on | date | advanced when marked paid |
| default_wallet_id | uuid fk null | |
| debt_id | uuid fk null | EMIs link to their debt |
| remind_days_before | smallint | default 3 |
| is_active | bool | |

### debts
| Column | Type | Notes |
|---|---|---|
| kind | enum (`home_loan`, `gold_loan`, `personal_loan`, `emi`, `friend`, `other`) | |
| name | text | "Gold loan – chain" |
| lender | text | |
| principal_minor | bigint | original |
| outstanding_minor | bigint | maintained by trigger from payment splits (+ manual adjust) |
| interest_rate_bps | int null | 1100 = 11.00% p.a. |
| emi_minor | bigint null | |
| tenure_months | int null | EMIs: total installments |
| start_on | date | |
| due_on | date null | gold loan maturity |
| auction_on | date null | gold loan auction/notice date |
| pledged_asset_id | uuid fk assets null | |
| status | enum (`active`, `closed`) | |

### assets
| Column | Type | Notes |
|---|---|---|
| kind | enum (`property`, `gold`, `savings`, `investment`, `vehicle`, `other`) | |
| name | text | "2BHK flat (rented)" |
| value_minor | bigint | for gold, computed = grams × rate unless overridden |
| gold_grams | numeric(8,3) null | 1 sovereign = 8 g |
| gold_purity | smallint null | 22 / 24 |
| status | enum (`held`, `pledged`, `sold`) | |
| rent_category_id | uuid null | links rental income |
| valued_on | date | |

### wallet_balance_checks (find "unlogged" money)
| Column | Type | Notes |
|---|---|---|
| wallet_id | uuid fk | |
| checked_on | date | |
| actual_minor | bigint | what's really in the wallet/bank |
| expected_minor | bigint | `wallet_balances(checked_on)` snapshot at save time |
| adjustment_transaction_id | uuid fk null | the "Unlogged spend" expense created by `adjust_balance_check` |

The gap is not stored: **`gap = expected − actual`** (positive = money missing, i.e. unlogged spend; negative = more money than the records explain), returned by `record_balance_check` / `balance_check_gaps`.
| resolution | enum (`none`, `adjusted`) | `adjusted` = an "Unlogged spend" transaction was created for the gap |
| created_by | uuid fk members | |

### asset_valuations (history for net-worth chart)
`asset_id`, `valued_on date`, `value_minor bigint`. A row is added whenever an asset value or gold rate changes. Unique `(asset_id, valued_on)`.

### budgets
`category_id`, `month date (first of month)`, `limit_minor`. Unique `(household_id, category_id, month)`.

### goals
`name`, `target_minor`, `target_on date null`, `debt_id null` (goal = close this debt), `saved_minor` (manual or from linked transactions), `status`.

### household_settings (1:1 with households, admin-editable)
| Column | Type | Notes |
|---|---|---|
| household_id | uuid pk/fk | |
| gold_unit | enum (`gram`, `sovereign`, `tola`) | default `sovereign` (IN) |
| gold_rate_22k_minor_per_g | bigint null | manual |
| gold_rate_24k_minor_per_g | bigint null | manual |
| gold_rate_updated_on | date null | |
| personal_spend_visibility | enum (`everyone`, `admins`, `self`) | default `everyone` |
| require_note_above_minor | bigint null | ask for a note on big spends |
| default_reminder_time | time | default `21:00` (household tz) |

### member_preferences (1:1 with members, editable by that member)
| Column | Type | Notes |
|---|---|---|
| member_id | uuid pk/fk | |
| locale | text null | null = household locale; drives UI language |
| date_format | enum (`DMY_SLASH`, `DMY_DASH`, `D_MON_Y`, `MDY_SLASH`, `YMD_ISO`) | default from country |
| time_format | enum (`h12`, `h24`) | default from country |
| number_system | enum (`indian`, `international`) | `1,25,000` vs `125,000` |
| compact_amounts | bool | `₹1.25L` in tiles/charts |
| theme | enum (`system`, `light`, `dark`) | |
| start_screen | enum (`home`, `add`, `history`) | mobile |
| default_wallet_id | uuid fk null | Quick Add prefill |
| default_payment_method | payment_method | default `upi` |
| hide_amounts | bool | privacy mode: shows `₹ •••` until tapped |
| app_lock | enum (`none`, `biometric`, `pin`) | mobile only |
| lock_after_minutes | smallint (0, 1, 5) | how long the app may stay in the background before the lock screen returns; default 0 = immediately |
| haptics | bool | default true |
| notify_daily_nudge | bool | |
| daily_nudge_time | time null | null = household default |
| notify_bills | bool | |
| notify_debt_dates | bool | gold loan auction/due |
| notify_monthly_summary | bool | |
| quiet_hours_start / quiet_hours_end | time null | no pushes in this window |

### push_tokens
`member_id`, `expo_token` (unique), `platform`, `last_seen_at`. Dead Expo tokens are deleted by the reminder job; a member's tokens are deleted when their account is deleted.

### notification_log
Written only by the reminder job (service role). Dedupes sent reminders: `household_id`, `member_id`, `kind` (enum `notification_kind`: `daily_nudge`, `bill_due`, `debt_due`, `auction_warning`, `monthly_summary`), `ref_id uuid null` (bill/debt id; null for household-level kinds), `for_date date`, `sent_at`. `unique nulls not distinct (member_id, kind, ref_id, for_date)`.

## 3. Views & RPC (all `security invoker`, respect RLS)

| Name | Returns |
|---|---|
All report RPCs share one filter signature so the web's global filter bar maps 1:1:
`(p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null)` — written below as `(F)`.
Each returns rows ready for a chart **and** its table; previous-period comparison = call again with the shifted range.

| Name | Returns | Used by |
|---|---|---|
| `period_summary(F)` | income, expense, net, transfers, count | Overview, mobile Home |
| `cashflow_series(F, p_cycle_start_day int default null)` | per month: income, expense (fixed vs everyday), net. Months follow `households.cycle_start_day` (or the override); a cycle is **labelled by the calendar month it starts in** (cycle 25 Jan to 24 Feb = "Jan"). All other reports use calendar months | Last 6 months block, Cash flow report |
| `category_breakdown(F)` | per category: amount, % of total, count | Where it went, Categories report |
| `income_by_source(F)` | per month × income category; avg/min/max | Income report |
| `member_breakdown(F)` | per member: income, expense, top category | Members card/report |
| `member_category_matrix(F)` | member × category amounts | Members report table |
| `daily_spend(F)` | per date: total, count, top category | Daily heatmap |
| `wallet_balances(p_on date default today)` | opening + income − expense ± transfers per wallet | Wallets settings, balance check |
| `balance_check_gaps(F)` | per check: expected, actual, gap | Unlogged money block & report |
| `upcoming_bills(p_days int default 7)` | `item_kind` (`bill` / `debt_due` / `auction`), id, name, `due_on`, `days_left`, amount, … Active bills due on or before today+N **including overdue** ones (negative `days_left`); debt due/auction dates only inside `[today, today+N]`. Today = household timezone | Bills card, reminders |
| `debt_progress()` | per debt: paid %, outstanding, est. payoff, interest paid this FY | Loans |
| `debt_outstanding_series(p_from, p_to)` | per month × debt outstanding | Debts report, loan detail |
| `budget_vs_actual(p_from, p_to)` | per category: budget, actual, % | Budgets |
| `net_worth_series(p_from, p_to)` | per month: assets by kind, debts, net | Net worth page |
| `pivot_year(p_fy_start date)` | category × 12 months + total + avg | Year summary report |
| `goal_progress()` | per goal: saved, remaining, %, days left, monthly needed, reached | Goals |
| `category_usage_counts(p_since date default null, p_member_id uuid default null)` | category use counts (default last 90 days), optionally per member | Quick Add ordering |
| `export_household()` | jsonb of all household data (backup/export) | Settings, Data |

### Write RPCs (security invoker unless noted; errors are `RAISE EXCEPTION '<code>'`)

| Name | Behaviour |
|---|---|
| `create_household(p_name, p_country_code, p_currency_code, p_timezone, p_locale, p_fy_start_month, p_week_start, p_display_name) -> uuid` | creates household + settings + defaults, caller becomes admin (`already_in_household`) |
| `join_household(p_code, p_display_name) -> uuid` | security definer; `invalid_invite_code`, `invite_expired`, `invite_used` |
| `create_invite() -> text`, `add_managed_member(p_display_name) -> uuid` | admin only (`not_admin`) |
| `my_context() -> jsonb` | `{household, settings, member, preferences, deletion_requested_at}`; `household.deletion_requested_at` carries the same date; null when there is no household |
| `mark_bill_paid(p_bill_id, p_amount_minor, p_wallet_id, p_occurred_on, p_note, p_principal_minor, p_interest_minor) -> (transaction_id, next_due_on, is_active)` | creates the expense and advances `next_due_on`. **Debt-linked bills (EMIs):** interest = `round(outstanding × rate_bps / 12 / 10000)`, the rest is principal (capped at outstanding; any excess is counted as interest) unless principal and/or interest are given (they must add up to the amount, else `invalid_split`). `once` bills deactivate |
| `record_debt_payment(p_debt_id, p_amount_minor, p_principal_minor, p_interest_minor, p_wallet_id, p_occurred_on, p_note) -> uuid` | one-off payment with explicit split |
| `record_balance_check(p_wallet_id, p_checked_on, p_actual_minor) -> (check_id, expected_minor, actual_minor, gap_minor)` | gap = expected − actual |
| `adjust_balance_check(p_check_id) -> uuid` | books a positive gap as an "Unlogged spend" expense dated at the check (`no_gap`, `already_adjusted`) |
| `update_gold_rate(p_rate_22k, p_rate_24k) -> int` | admin; revalues non-sold gold assets, adds valuations |
| `register_push_token(p_expo_token, p_platform) -> uuid` | takes over a token held by another member of the same device |
| `request_household_deletion(p_confirm_name text) -> timestamptz` | admin; name must match exactly (`name_mismatch`); starts the 7-day grace; idempotent |
| `cancel_household_deletion()` | admin; clears the request |
| `my_account_deletion_blocker() -> text` | `'last_admin'` when the caller is the last active admin of a household that has other active login members, else null |
| `account_deletion_blocker(p_user_id uuid) -> text` | same check for any user; **service role only** (used by the `delete-account` Edge Function) |
| `reminder_month_totals(p_household_id, p_from, p_to)` | service role only (reminder job) |

Performance: all filter on `(household_id, occurred_on)` index; if any report gets slow, add a materialized `daily_category_totals` refreshed by trigger/cron (not before it's needed).

**Transfers are excluded from income/expense totals** everywhere.

## 4. RLS

```sql
create schema private;

create function private.is_household_member(hid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.household_id = hid and m.user_id = (select auth.uid()) and m.is_active
  );
$$;

create function private.is_household_admin(hid uuid) ... -- same + role = 'admin'
```

| Table | select | insert/update | delete |
|---|---|---|---|
| households, household_settings | member | admin (update) | admin |
| member_preferences | member (read) | own row only | — |
| members | member | admin | admin |
| invites | admin | admin | admin |
| wallets, categories, bills, debts, assets, asset_valuations, wallet_balance_checks, budgets, goals | member | member | member (soft/archive preferred) |
| transactions | member | member | member — soft delete via update |
| push_tokens | own rows | own rows | own rows |

Joining a household with an invite code goes through RPC `join_household(p_code text)` (`security definer`, validates code + expiry, inserts member).

## 5. Seed data (example family — fake, public)

`backend/supabase/seed.sql` creates the **"Example Family"** used for local dev, tests, screenshots and a future public demo:

| Member | Role | Income |
|---|---|---|
| Lakshmi (mother) | admin | Salary ₹30,000 |
| Ravi (father) | member | Freelance ₹5k–₹18k varies |
| Arun (son) | member | Salary ₹35,000 |
| Priya (daughter) | member | Pocket money |

Plus: rental income ₹9,000; home loan; one gold loan with auction date; phone EMI; 3 months of random transactions. **Do not use real family data here.**

## 6. Account and household deletion

**Account (`delete-account` Edge Function, api `deleteMyAccount`).** Verifies the caller's JWT, refuses with `last_admin` (HTTP 409) when `account_deletion_blocker` says so (promote another admin first), deletes the caller's push tokens, then `auth.admin.deleteUser`. The FK action `members.user_id on delete set null` turns their member row into a managed member; `members_guard` allows exactly that transition (user_id to null while the auth user no longer exists). A sole login in a household may delete their account; the household keeps its data and can be re-claimed only through support, so the UI should offer household deletion first.

**Household (7-day grace).** `request_household_deletion` sets `households.deletion_requested_at = now()`; every member sees it in `my_context()` and the admin can `cancel_household_deletion()` until the purge. The column cannot be changed by direct client updates (trigger `households_deletion_guard`). `pg_cron` job `purge-households` (daily 21:30 UTC = 03:00 IST) runs `private.purge_households()` (security definer), which deletes households requested more than 7 days ago. All tables reference `households(id) on delete cascade` and composite FKs are checked at statement end, so one delete removes everything FK-safely (the last-admin and split triggers skip cascade deletes). Auth users are untouched and can onboard again.

## 7. Behaviour decisions

- **Gap sign:** `gap = expected − actual` everywhere (`record_balance_check`, `balance_check_gaps`).
- **Transfers and soft-deleted rows never count** in any report.
- **Mark paid, interest rule:** see `mark_bill_paid` above.
- **Cashflow cycle labelling:** see `cashflow_series` above.
- **`upcoming_bills` includes overdue bills**, not overdue debt dates.
- **Idempotent create:** `createTransaction({ id })` is `insert … on conflict (id) do nothing`; the existing row is returned (RLS still applies, another household's id is `not_found`).
- **Members:** only admins change role/is_active (`not_admin`); a member edits only their own display fields; the last admin is protected (`last_admin`).
- **Reminders:** `pg_cron` (every 15 min) calls `send-reminders` via `pg_net`; deduped by `notification_log`; inert until Vault holds `reminders_url` and `reminders_secret`.
- **Seed dates** are relative to "today" in `Asia/Kolkata`, not the server's UTC date.

## 8. Migration conventions

- File names from CLI: `YYYYMMDDHHMMSS_short_name.sql`.
- One concern per migration. Include RLS + indexes in the same migration as the table.
- Enums: add values with `alter type … add value`; never remove.
- After change: `pnpm --filter @home-money/backend db:reset && db:types && test:db`.
