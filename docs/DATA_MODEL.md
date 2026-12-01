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
            └─< push_tokens ── member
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
| cycle_start_day | smallint 1–28 | default `1`; "month" for reports/budgets starts this day (e.g. salary day) |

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
| note | text ≤ 200 | |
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
| haptics | bool | default true |
| notify_daily_nudge | bool | |
| daily_nudge_time | time null | null = household default |
| notify_bills | bool | |
| notify_debt_dates | bool | gold loan auction/due |
| notify_monthly_summary | bool | |
| quiet_hours_start / quiet_hours_end | time null | no pushes in this window |

### push_tokens
`member_id`, `expo_token`, `platform`, `last_seen_at`.

## 3. Views & RPC (all `security invoker`, respect RLS)

| Name | Returns |
|---|---|
All report RPCs share one filter signature so the web's global filter bar maps 1:1:
`(p_from date, p_to date, p_wallet_ids uuid[] default null, p_member_ids uuid[] default null)` — written below as `(F)`.
Each returns rows ready for a chart **and** its table; previous-period comparison = call again with the shifted range.

| Name | Returns | Used by |
|---|---|---|
| `period_summary(F)` | income, expense, net, transfers, count | Overview, mobile Home |
| `cashflow_series(F)` | per month: income, expense (fixed vs everyday), net | Last 6 months block, Cash flow report |
| `category_breakdown(F)` | per category: amount, % of total, count | Where it went, Categories report |
| `income_by_source(F)` | per month × income category; avg/min/max | Income report |
| `member_breakdown(F)` | per member: income, expense, top category | Members card/report |
| `member_category_matrix(F)` | member × category amounts | Members report table |
| `daily_spend(F)` | per date: total, count, top category | Daily heatmap |
| `wallet_balances(p_on date default today)` | opening + income − expense ± transfers per wallet | Wallets settings, balance check |
| `balance_check_gaps(F)` | per check: expected, actual, gap | Unlogged money block & report |
| `upcoming_bills(p_days int)` | bills due within N days, incl. debt due/auction dates | Bills card, reminders |
| `debt_progress()` | per debt: paid %, outstanding, est. payoff, interest paid this FY | Loans |
| `debt_outstanding_series(p_from, p_to)` | per month × debt outstanding | Debts report, loan detail |
| `budget_vs_actual(p_from, p_to)` | per category: budget, actual, % | Budgets |
| `net_worth_series(p_from, p_to)` | per month: assets by kind, debts, net | Net worth page |
| `pivot_year(p_fy_start date)` | category × 12 months + total + avg | Year summary report |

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

## 6. Migration conventions

- File names from CLI: `YYYYMMDDHHMMSS_short_name.sql`.
- One concern per migration. Include RLS + indexes in the same migration as the table.
- Enums: add values with `alter type … add value`; never remove.
- After change: `pnpm --filter backend db:reset && db:types && test:db`.
