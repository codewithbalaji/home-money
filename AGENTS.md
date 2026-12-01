# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, etc.) and human contributors working on **Home Money**. Read this first, then the doc relevant to your task.

## Project in one line

A family money tracker: members log income/expenses (mostly UPI, some cash), track loans/EMIs/gold loans, assets and net worth, and use simple what-if tools to make decisions. Web (Next.js) + Android app (Expo) on one Supabase backend.

## Read before you code

| Task | Read |
|---|---|
| Any feature | `docs/PRODUCT.md` (scope — don't build what's out of scope) |
| Any UI | `docs/DESIGN.md` (shared system + "not allowed" list) |
| Web UI | `web/DESIGN.md` |
| Mobile UI | `app/DESIGN.md` |
| Settings, formats, locale | `docs/SETTINGS.md` |
| Web page | `docs/WEB.md` |
| Mobile screen | `docs/MOBILE.md` |
| Schema / SQL / RLS | `docs/DATA_MODEL.md` |
| Infra / libs | `docs/ARCHITECTURE.md`, `docs/decisions/` |
| Queries, RPCs, lists, loading | `docs/ARCHITECTURE.md` § 7 Performance |
| Tests | `docs/TESTING.md` |
| What to build next | `docs/ROADMAP.md` |

`docs/private/family-profile.md` (gitignored) contains the real family's numbers. You may read it for context, but **never copy real names, amounts, or loan details into committed files** — not into code, seeds, tests, fixtures, docs, or commit messages. Use the example family in `docs/DATA_MODEL.md` § Seed data.

## Repository layout

```
web/       Next.js 16 App Router site → Cloudflare Workers (OpenNext)
app/       Expo SDK 58 React Native app (Expo Router) → Android APK
backend/   supabase/ (config, migrations, seed, tests, functions)
           src/      shared TS package "@home-money/backend":
                     db types, zod schemas, money + loan math, i18n messages
docs/      product + engineering docs
```

Workspace packages: `web`, `app`, `@home-money/backend`. Web and app import shared code **only** from `@home-money/backend` — never from each other.

## Commands

```bash
pnpm install
pnpm dev                          # turbo: all dev servers
pnpm lint / pnpm format           # Biome
pnpm typecheck                    # tsc across workspaces
pnpm test                         # Vitest (backend/src, web) + jest-expo (app)
pnpm test:e2e                     # Playwright (web)
pnpm --filter @home-money/backend db:start    # supabase start
pnpm --filter @home-money/backend db:reset    # re-apply migrations + seed
pnpm --filter @home-money/backend db:types    # regenerate src/database.types.ts
pnpm --filter @home-money/backend test:db     # supabase test db (pgTAP)
pnpm --filter @home-money/backend test:integration  # api vs local Supabase
pnpm --filter web check:bundle --routes            # first-load JS ≤ 200 KB/route
```

Before saying a task is done: `pnpm lint && pnpm typecheck && pnpm test` pass, plus `test:db` (incl. perf tests) if SQL changed and `test:e2e` if a web flow changed.

## Non-negotiable rules

### Money
- Store money as **integer minor units** (paise for INR) in `bigint` columns named `*_minor`. Never floats, never `numeric` for amounts.
- Convert only at the edges with helpers in `@home-money/backend/money` (`toMinor`, `fromMinor`, `formatMoney`, `formatCompactMoney`). They take the currency + user preferences.
- Never hard-code `₹`, `INR`, `en-IN`, or grouping. Default (India) output is `₹1,25,000` / `₹1.25L`, but it comes from settings.
- Amounts are always **positive**; direction comes from `kind` (`income` | `expense` | `transfer`).
- A transfer between family members (e.g. salary handed to the household manager, daily pocket money) is a **transfer**, never an expense + income pair. Double counting is the #1 bug to avoid.

### Dates
- Use the **household timezone** (default `Asia/Kolkata`) for "today" and month boundaries — never the device or server timezone. Helpers in `@home-money/backend/dates`.
- Transaction dates are `date` (`occurred_on`), not timestamps.
- "This month" = the household's cycle (`cycle_start_day`, default 1st). Financial year from `fy_start_month` (default April).
- Display dates/times only via `formatDate` / `formatTime` with the member's preferences. No `toLocaleDateString()` with hard-coded args.

### Settings
- All settings and preferences are specified in `docs/SETTINGS.md`. Read prefs through `useSettings()` (web/app); never duplicate defaults — they live in `@home-money/backend/locale/presets.ts`.

### Database
- Every table has `household_id` and **RLS enabled** with policies using `private.is_household_member()`.
- Never edit an applied migration; add a new one (`supabase migration new <name>`).
- Every new table/policy/function gets pgTAP tests in `backend/supabase/tests/`.
- After schema changes run `db:types` and commit the generated file.
- Soft delete transactions (`deleted_at`); hard delete nothing financial.
- Never use the secret (`service_role`) key in web or app code; clients use only the publishable (anon) key. It exists only in edge functions / CI secrets.

### Performance
Full rules + budgets: `docs/ARCHITECTURE.md` § 7. The short version:
- **No custom API server / no Next.js API routes as a data proxy.** Web reads in Server Components, writes via Server Actions or optimistic mutations; app calls Supabase directly; secrets/3rd-party/push go in Edge Functions (ADR 0002).
- **One round trip per screen.** Summaries and reports are Postgres RPCs; related rows via PostgREST embedding — never a query per row.
- **RLS must be fast:** `(select auth.uid())`, `private.is_household_member()` helper, index every policy and foreign-key column.
- Name columns (no `select('*')`), keyset pagination (no deep `offset`), avoid exact counts.
- Every new RPC or list query ships with a perf test on the 100k-row perf dataset: index scan, < 50 ms (TESTING.md § Performance).
- Web: `"use client"` only on interactive leaves, `<Suspense>` per block, charts lazy-loaded, no client fetch waterfalls.
- App: optimistic Quick Add, persisted query cache (no spinner when cached data exists), FlashList for lists.

### Code
- TypeScript strict, no `any`, no non-null `!` without a comment explaining why.
- Validate all user input with zod schemas from `@home-money/backend/schemas` (shared by web + app).
- Data access through TanStack Query hooks; no ad-hoc fetching in components.
- Server Components by default on web; `"use client"` only where interactivity requires it.
- All user-facing strings go through i18n (`next-intl` on web, `i18next` on app) (+ `i18next-icu`) with keys in `backend/src/i18n/en/<area>.json` (ICU syntax `{name}`, never `{{name}}`). No hard-coded copy. Every key also needs its Tamil translation in `backend/src/i18n/ta/<area>.json` (parity is tested; glossary in `ta/GLOSSARY.md`).
- Keep it simple. This is a family app — prefer the boring solution. No new dependency without a reason in the PR description; big ones need an ADR in `docs/decisions/`.

### UI
- Follow `docs/DESIGN.md` + the app's own `DESIGN.md`: tokens only (no raw hex), ink-blue brand, **no gradients / purple / glow / glassmorphism / emoji icons**, never color-only meaning, light + dark themes, works at 360px width.
- Build only pages/features listed in `docs/PRODUCT.md`, `docs/WEB.md`, `docs/MOBILE.md`. UI reference images are for visual quality only — never copy their features.
- Every form usable with one hand on mobile; amount entry first.

### Git
- Conventional Commits: `feat(web): …`, `fix(backend): …`, `docs: …`, `test(app): …`.
- Small PRs, one concern each. CI must be green.
- Never commit `.env*`, keystores, APKs, or `docs/private/`.

## Free-tier limits to respect

- **Supabase Free**: 500 MB DB, 1 GB storage, pauses after 7 days idle (a GitHub Action pings it), 2 projects max.
- **Cloudflare Workers Free**: 100k requests/day, 3 MiB compressed worker bundle — watch bundle size; avoid heavy server-side deps.
- **Expo**: build APKs locally (`eas build --local` / Gradle); don't rely on paid EAS build minutes.

## When unsure

Check `docs/ROADMAP.md` for the current phase and `docs/PRODUCT.md` § Out of scope. If a decision isn't covered by docs, write a short ADR in `docs/decisions/` and ask the maintainer.
