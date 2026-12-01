# Website — Pages Plan (`web/`)

What each page is for. Visual layout lives in [`web/DESIGN.md`](../web/DESIGN.md); shared design rules in [DESIGN.md](DESIGN.md).
Scope rule: every page, card and report below maps to a need in [PRODUCT.md](PRODUCT.md). Don't add pages or options that aren't listed here without updating PRODUCT.md first.

The website is the **planner's desk** — charts and tables to understand where money goes and decide what to do next. Logging works here too, but mostly happens on mobile.

## 1. Navigation

Sidebar: **Overview · Transactions · Reports · Bills · Loans · Plan · Net worth · Settings**
Page header (only where used): member filter · period picker (month, or salary-day cycle per household setting) · **+ Add**.
Filters live in the URL (nuqs) so back/forward and bookmarks work.

## 2. Pages

| Route | Page | Purpose | Phase |
|---|---|---|---|
| `/login`, `/signup` | Auth | Google / email+password | 1 |
| `/onboarding` | Setup | Country + household name → my wallets → join code for others | 1 |
| `/` | **Overview** | This month at a glance | 1 |
| `/transactions` | **Transactions** | Every entry: find, fix, filter, export | 1 |
| `/reports` | **Reports** | List of reports | 1–3 |
| `/reports/[slug]` | Report | Chart + table + CSV | 1–3 |
| `/bills` | **Bills** | Recurring bills & EMIs, mark paid | 2 |
| `/loans`, `/loans/[id]` | **Loans** | Debts, payments, payoff what-if | 2 |
| `/plan` | **Plan** | Budgets, goals, calculators | 3 |
| `/net-worth` | **Net worth** | Assets (flats, gold, savings) − debts, over time | 3 |
| `/settings/*` | Settings | See §5 and [SETTINGS.md](SETTINGS.md) | 1 |

## 3. Overview

| Block | Shows | Answers | Phase |
|---|---|---|---|
| Money in · Money out · Left | Three numbers + change vs last month | How did this month go? | 1 |
| Where it went | Top categories, sorted bars → Categories report | Where did money go? | 1 |
| By member | Spend per person | Who spent what? | 1 |
| Last 6 months | In vs out bars → Cash flow report | Are we saving or losing? | 1 |
| Recent transactions | 8 latest → Transactions | Did everyone log? | 1 |
| Due in next 14 days | Bills, EMIs, gold-loan dates with Mark paid | What must we pay soon? | 2 |
| Loans | Progress per debt, auction warning | How close are we to getting the gold back? | 2 |
| Unlogged money | Gap from latest balance check | How much did we forget to log? | 2 |
| Budgets | Categories near/over limit | Are we sticking to plan? | 3 |

## 4. Reports

Every report: summary numbers → chart → full data table → **Export CSV**. Clicking a bar or row opens Transactions with the same filters. "Compare with previous period" toggle where time-based.

| Slug | Report | Question it answers | Table | Phase |
|---|---|---|---|---|
| `categories` | **Spending by category** | Where did the money go, and what grew vs last month? | Category · Amount · % · Last period · Change | 1 |
| `cash-flow` | **Cash flow** | Are we saving or losing each month? Fixed (bills/EMIs) vs everyday split | Month · In · Out (fixed / everyday) · Net · Saved % | 1 |
| `members` | **Members** | Who spends on what? | Member × category amounts + totals | 2 |
| `income` | **Income** | How steady is income? Dad's monthly business income, 6-month average, min/max | Month × source (salary, rent, business) | 2 |
| `daily` | **Daily spending** | Which days and weekdays leak money? | Date · Total · Entries · Top category | 2 |
| `debts` | **Debts** | When is each debt closed? Interest paid this year | Debt · Outstanding · Rate · EMI · Paid % · Payoff date | 2 |
| `unlogged` | **Unlogged money** | How much went unrecorded, per wallet? | Wallet · Check date · Expected · Actual · Gap | 2 |
| `budgets` | **Budget vs actual** | Did we stick to the budget? | Category · Budget · Actual · Left | 3 |
| `year` | **Year summary** | Full financial-year picture | Category × 12 months + total + average | 3 |

## 5. Settings

| Route | Section | Who |
|---|---|---|
| `/settings` | Profile (name, avatar, email, password, sign out) | everyone |
| `/settings/preferences` | Language, date/time format, number style, theme, hide amounts, Quick Add defaults | everyone |
| `/settings/notifications` | Daily nudge time, bills, debt dates, monthly summary, quiet hours | everyone |
| `/settings/household` | Name, country, currency, timezone, FY start, week start, cycle start day, gold unit & rate, visibility | admin |
| `/settings/members` | Members, roles, managed members, invite codes | admin |
| `/settings/wallets` | Wallets, opening balances, balance check | everyone |
| `/settings/categories` | Categories (add, rename, icon, hide, reorder) | everyone |
| `/settings/data` | Export CSV/JSON, delete account / household | everyone / admin |

## 6. Implementation notes

- Each Overview block and report calls **one SQL RPC** ([DATA_MODEL.md § 3](DATA_MODEL.md#3-views--rpc-all-security-invoker-respect-rls)); no client-side aggregation of raw rows.
- Server Components do the first fetch; TanStack Query handles filter changes and mutations.
- Charts: Recharts, client-only via `next/dynamic` (keeps the Cloudflare worker bundle small).
- Tables: TanStack Table + shadcn table components.
- Every chart has a table or text equivalent for screen readers.
- Playwright test per page's primary flow ([TESTING.md](TESTING.md)).
