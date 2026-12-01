# Architecture — Home Money

## 1. Overview

```
┌──────────────────┐      ┌──────────────────┐
│  web/ (Next.js)  │      │  app/ (Expo RN)  │
│  Cloudflare      │      │  Android APK     │
│  Workers/OpenNext│      │                  │
└────────┬─────────┘      └────────┬─────────┘
         │  supabase-js (anon key + user JWT)│
         │  imports @home-money/backend      │
         ▼                                   ▼
┌─────────────────────────────────────────────────────┐
│ Supabase (Free)                                     │
│  Auth (Google, email/password)                      │
│  Postgres + RLS (household isolation)               │
│  SQL views / RPC functions (summaries, reports)     │
│  pg_cron → Edge Function → Expo Push (reminders)    │
└─────────────────────────────────────────────────────┘
```

- **No custom API server.** Clients talk to Supabase directly; security is enforced by **Row Level Security**. Aggregations live in SQL (views/RPC) so web and app get identical numbers.
- **Shared logic** (types, validation, money math, loan math, i18n strings, design tokens) lives in `backend/src` as the workspace package `@home-money/backend`.

## 2. Tech stack

Versions = latest stable at time of writing (2026-12); pin exact versions at scaffold time.

### Monorepo & tooling
| Tool | Version | Why |
|---|---|---|
| Node.js | 24 LTS | Runtime |
| pnpm | 9.x+ | Workspaces, fast, disk-efficient |
| Turborepo | 2.x | Task pipeline + caching |
| TypeScript | 7.x (strict) | Native-speed compiler |
| Biome | 2.x | Lint + format (one tool, fast) |
| Lefthook | latest | Pre-commit: biome + typecheck staged |
| GitHub Actions | — | CI (free) |

### Web — `web/`
| Concern | Choice |
|---|---|
| Framework | **Next.js 16** App Router, React 19, Server Components |
| Hosting adapter | **@opennextjs/cloudflare** + Wrangler → Cloudflare Workers |
| Styling | **Tailwind CSS 4** + **shadcn/ui** (Radix primitives) |
| Auth/session | **@supabase/ssr** (cookie sessions, middleware refresh) |
| Data | Server Components fetch on server; **TanStack Query** for client mutations/optimistic updates |
| Forms | react-hook-form + zod (shared schemas) |
| Charts | Recharts (client-only, lazy loaded) |
| Tables | TanStack Table + shadcn table |
| URL state | nuqs (filters and period in query params) |
| i18n | next-intl (messages from `@home-money/backend/i18n`) |
| Icons | lucide-react |
| Theme | next-themes (light/dark/system) |

### Mobile — `app/`
| Concern | Choice |
|---|---|
| Framework | **Expo SDK 58**, React Native (New Architecture), **Expo Router** |
| Styling | NativeWind (version matching Expo SDK) |
| Auth | supabase-js + `expo-secure-store` session storage; Google via `expo-auth-session` |
| Data | TanStack Query (+ persisted cache via AsyncStorage/MMKV) |
| Forms | react-hook-form + zod |
| Charts | react-native-gifted-charts (+ react-native-svg) |
| Notifications | expo-notifications (Expo Push Service — free) |
| i18n | i18next + react-i18next (+ ICU plugin) |
| Icons | lucide-react-native |
| Build | `eas build --local -p android --profile preview` → APK |
| Updates | Optional: EAS Update (free tier) for JS-only fixes without new APK |

### Backend — `backend/`
| Concern | Choice |
|---|---|
| Platform | **Supabase Free** (Postgres 17, Auth, Storage, Edge Functions) |
| Local dev | Supabase CLI + Docker (`supabase start`) |
| Schema | SQL migrations in `supabase/migrations/` (CLI-managed) |
| Types | `supabase gen types typescript` → `src/database.types.ts` |
| Security | RLS on every table; helper functions in `private` schema |
| Scheduled jobs | `pg_cron` + `pg_net` → Edge Function `send-reminders` |
| Edge Functions | Deno/TypeScript (reminders, invite join) |
| DB tests | **pgTAP** via `supabase test db` |

### Shared package — `backend/src` (`@home-money/backend`)
```
src/
  database.types.ts   generated
  supabase.ts         typed client factory (web/app pass their storage)
  schemas/            zod: transaction, bill, debt, asset, goal…
  money/              toMinor, fromMinor, formatMoney, formatCompactMoney
  locale/             country presets (currency, tz, date format, FY start…), resolvePrefs()
  finance/            emi(), amortize(), payoffDate(), sipFutureValue(), goldValue()
  dates/              household-tz "today", cycle/FY boundaries, formatDate/Time, bill next-due
  i18n/en/*.json      all UI strings (ICU format), one file per area
  design/tokens.ts    colors, spacing, radii
```
Pure functions only — no React — so web, app, and edge functions can all use them.

## 3. Repository structure

```
home-money/
├── package.json              # root scripts, devDeps (turbo, biome, lefthook)
├── pnpm-workspace.yaml       # web, app, backend
├── turbo.json
├── biome.json
├── tsconfig.base.json
├── .github/workflows/
│   ├── ci.yml                # lint, typecheck, unit, pgTAP, Playwright
│   ├── deploy-web.yml        # main → Cloudflare
│   ├── db-migrate.yml        # main → supabase db push
│   └── keepalive.yml         # weekly ping so Supabase Free doesn't pause
├── web/
│   ├── app/                  # routes (see docs/WEB.md)
│   ├── components/
│   ├── lib/                  # supabase server/client, queries
│   ├── e2e/                  # Playwright
│   ├── open-next.config.ts
│   └── wrangler.jsonc
├── app/
│   ├── app/                  # Expo Router routes (see docs/MOBILE.md)
│   ├── components/
│   ├── lib/
│   ├── .maestro/             # Maestro flows
│   ├── app.config.ts
│   └── eas.json
├── backend/
│   ├── package.json          # name: @home-money/backend
│   ├── src/
│   └── supabase/
│       ├── config.toml
│       ├── migrations/
│       ├── seed.sql          # example family (fake data)
│       ├── tests/            # *.test.sql (pgTAP)
│       └── functions/
└── docs/
```

## 4. Auth & households

- Providers: **Google** (easiest on Android) and **email + password**. No SMS OTP (costs money); no magic links (free SMTP is rate-limited to a few emails/hour).
- First user creates a household → becomes `admin`.
- Admin creates an **invite code** (6 chars, expires in 7 days). Others sign up and enter the code → join as `member`.
- Admin can add **managed members** (no login) so others can log on their behalf.
- Sessions are long-lived (refresh tokens) so parents log in once.
- One household per user (MVP).

## 5. Security

- RLS: a row is visible/writable only if `private.is_household_member(household_id)`.
- Admin-only: manage members, invites, delete household.
- Only `anon` key in clients; `service_role` only in Edge Functions + CI secrets.
- All inputs validated client-side (zod) **and** by DB constraints (`check`, FKs, `not null`).
- Security headers via Next.js middleware (CSP, HSTS, X-Frame-Options).
- Run `supabase db lint` and Supabase Security Advisor in CI before migrations deploy.
- No analytics/trackers. Errors: optional Sentry free tier with PII scrubbing (later).

## 6. Data flow examples

**Quick Add (app):** form → zod validate → `useMutation` → `supabase.from('transactions').insert()` → optimistic update of dashboard cache → RLS checks membership → done.

**Dashboard (web):** Server Component → `supabase.rpc('month_summary', { p_month })` → render tiles/charts → client components hydrate for month switching via TanStack Query.

**Reminders:** `pg_cron` every 15 min → `net.http_post` to Edge Function → for each member whose local reminder time (household tz, member prefs, quiet hours) falls in this window: bills due ≤ N days, members without today's entry → Expo Push API.

## 7. Performance & limits

The app must feel instant. At family scale (~10–20k transactions/year) Postgres work is milliseconds; what makes apps slow is **network round trips** and **badly written RLS**. Rules below are binding (see also AGENTS.md § Performance).

### 7.1 Where code runs (no custom API server — ADR 0002)

| Client | How it reads | How it writes |
|---|---|---|
| Web | **Server Components** via `@supabase/ssr` (user JWT, RLS applies) → HTML streamed to the browser | **Server Actions**, or client `useMutation` for optimistic UI |
| App | `supabase-js` directly (one hop: phone → Supabase) | `useMutation` with optimistic update |
| Totals / reports | **Postgres RPC / views** (`security invoker`) — math happens in the DB, one call per screen | — |
| Secrets / 3rd-party / push | **Supabase Edge Functions** (only place `service_role` exists) | — |

No Next.js API routes as a data proxy: they add a hop, double the code, and burn the Workers request quota.

### 7.2 Database & queries
- **Region:** Supabase project in **Mumbai (`ap-south-1`)**, nearest the family.
- **RLS that stays fast:** wrap auth calls as `(select auth.uid())`; membership check via `private.is_household_member()` (`stable security definer`, `set search_path = ''`); index every column a policy filters on (`household_id`, `members(user_id, household_id)`).
- **Indexes match screens:** `(household_id, occurred_on desc) where deleted_at is null`, `(household_id, category_id)`, `(household_id, member_id)` — see DATA_MODEL.md. Every foreign key gets an index.
- **One round trip per screen:** Overview = one `month_summary` RPC, not N queries. Related data via PostgREST embedding (`select('id, amount_minor, category:categories(name, icon)')`), never per-row follow-up queries.
- **Lean selects:** name the columns; no `select('*')` in app code.
- **Keyset pagination** for lists (`occurred_on, id` < last seen), page size 50; never `offset` for deep pages.
- **Counts:** `count: 'estimated'` or none; exact counts only where a number is shown.
- **No premature caching tables:** a materialized summary is added only when a measured query misses its budget.

### 7.3 Web
- Server Components by default; `"use client"` only for interactive leaves. Pages stream with `<Suspense>` per block so the first numbers appear before charts.
- Charts (Recharts) lazy-loaded with `next/dynamic`, client-only.
- Watch bundle size: worker < 3 MiB compressed (CI check), first-load JS per route ≤ 200 KB gzip.
- `next/font` for Inter (no layout shift); no client-side waterfalls (fetch in parallel with `Promise.all` on the server).

### 7.4 App
- TanStack Query cache **persisted** (MMKV/AsyncStorage) → app opens on last-known data, refreshes in the background; no spinner when cached data exists.
- Quick Add is optimistic: UI updates immediately, syncs after; failures roll back with a toast.
- Long lists use **FlashList**; memoize rows; no inline heavy computation in render.
- Hermes (default), lazy-load rarely used screens.

### 7.5 Budgets (checked, not assumed)

| What | Budget |
|---|---|
| Quick Add perceived save | < 100 ms (optimistic) |
| Overview server response (web, from India) | < 300 ms p95 |
| App cold start → cached data visible | < 1 s on a mid-range Android |
| Any RPC / list query on the 100k-row perf dataset | < 50 ms DB time, index scan (no seq scan on `transactions`) |
| Web worker bundle | < 3 MiB compressed |
| Web first-load JS per route | ≤ 200 KB gzip |

How they're checked: see TESTING.md § Performance.

### 7.6 Free-tier limits
- Cloudflare Workers free: 100k req/day, **3 MiB** compressed bundle — keep server deps minimal; charts are client-only.
- Supabase free: 500 MB DB (years of family data), pauses after 7 idle days → `keepalive.yml`.

## 8. Decisions

See `docs/decisions/`. Key ADRs:
- 0001 Monorepo with 3 workspaces (web, app, backend)
- 0002 Supabase direct access + RLS, no custom API server (amended: where code runs + performance rules)
- 0003 Money as integer minor units
- 0007 Configurable locale, currency & timezone
- 0004 Cloudflare Workers via OpenNext for web hosting
- 0005 Sideloaded APK built locally, no Play Store
