# Testing — Home Money

Goal: confidence that **money numbers are correct** and **family data is never visible to another household**. Those two get the most tests.

## Pyramid

| Layer | Tool | Location | Runs in CI |
|---|---|---|---|
| Static | Biome, TypeScript strict | all | ✅ every PR |
| DB: schema, RLS, functions | **pgTAP** (`supabase test db`) | `backend/supabase/tests/*.test.sql` | ✅ |
| Shared logic (money, finance, dates, schemas) | **Vitest** | `backend/src/**/*.test.ts` | ✅ |
| Web components & hooks | **Vitest** + Testing Library (jsdom) | `web/**/*.test.tsx` | ✅ |
| Web end-to-end | **Playwright** (+ `@axe-core/playwright`) | `web/e2e/*.spec.ts` | ✅ against local Supabase |
| App components & hooks | **jest-expo** + React Native Testing Library | `app/**/*.test.tsx` | ✅ |
| App end-to-end | **Maestro** flows | `app/.maestro/*.yaml` | Manual / pre-release (emulator) |

> Why jest-expo for the app instead of Vitest? React Native's Metro/Babel transforms are officially supported by jest-expo; Vitest support for RN is still unofficial. Everything else uses Vitest.

## What must be tested

### pgTAP (backend)
- Every table has RLS enabled (`tests/00_rls_enabled.test.sql` loops over `pg_tables`).
- **Cross-household isolation:** user A cannot select/insert/update rows of household B — for every table.
- Non-admin cannot manage members/invites.
- `join_household`: valid code joins; expired/used code fails.
- Constraints: transfer needs `to_wallet_id`; amount > 0; split sums equal amount.
- RPCs: `month_summary` excludes transfers & soft-deleted rows; `wallet_balances` correct after transfers; `upcoming_bills` handles bimonthly + month-end (31st → Feb 28/29).

Use `basejump-supabase_test_helpers` (or local helpers) for `tests.create_supabase_user()` / `tests.authenticate_as()`.

### Vitest (shared logic) — aim 95%+ coverage
- `toMinor('149.50', 'INR') === 14950`; rejects `'1.234'`, negatives, NaN; `JPY` has 0 decimals.
- `formatMoney(12500000, INR, indian) === '₹1,25,000'`; international → `₹125,000`; `formatCompactMoney` → `₹1.25L`, `₹2.3Cr` (indian) / `₹125K`, `₹23M` (international).
- `formatDate` for every `date_format` option; 12h/24h time.
- `resolvePrefs()`: member pref → household → country preset fallback chain.
- `emi(principal, rate, months)` against known bank values.
- `amortize()` / `payoffDate()` with extra payments; zero-interest friend loan.
- `sipFutureValue()` against standard formula.
- Household-tz "today" and month boundaries around midnight UTC (Asia/Kolkata and a negative-offset tz); `cycle_start_day` = 25 cycles; FY start April vs January; bill next-due for bimonthly/yearly/31st.
- Property-based tests (fast-check) for money round-trips.

### Playwright (web)
Primary flows, each with an axe accessibility check:
1. Sign up → create household → onboarding → dashboard.
2. Second user joins with invite code.
3. Quick Add expense → appears in list and dashboard totals update.
4. Transfer pocket money → totals unchanged, wallet balances change.
5. Edit and delete (undo) a transaction.
6. Bill mark-paid → creates transaction, advances next due.
7. Loan payment → outstanding & progress update.
8. Household isolation smoke: user from another household sees empty state.

Config: projects for Desktop Chrome + Pixel 7 viewport; `webServer` runs `next dev` against local Supabase reset with seed; traces on first retry.

### jest-expo (app)
- Quick Add keypad input → amount (incl. `00`, backspace, max length).
- Category chip ordering by frequency.
- Hooks with mocked supabase client.

### Maestro (app, before each APK release)
- `quick-add.yaml`, `history-delete-undo.yaml`, `sign-in.yaml`.

## Commands

```bash
pnpm test                          # turbo: vitest + jest-expo
pnpm test:coverage
pnpm test:e2e                      # playwright
pnpm test:e2e --ui
pnpm --filter backend test:db      # pgTAP
maestro test app/.maestro          # emulator running
```

## CI (`.github/workflows/ci.yml`)

1. Install (pnpm cache) → `biome ci` → `typecheck`.
2. Unit tests (Vitest, jest-expo) with coverage.
3. `supabase start` → `supabase db reset` → `supabase test db` → `supabase db lint`.
4. Playwright against local stack; upload report on failure.

## Test data rules

- Only the **Example Family** seed or factory-generated fake data. Never real family numbers.
- Factories in `backend/src/testing/factories.ts`.
