# backend — Supabase + shared package

Two things live here:

1. **`supabase/`** — Supabase project: `config.toml`, SQL migrations, `seed.sql` (fictional Example Family), pgTAP tests, Edge Functions.
2. **`src/`** — workspace package `@home-money/backend` used by `web` and `app`: generated DB types, zod schemas, money & loan math, date helpers, i18n strings, design tokens.

- Data model & RLS: [../docs/DATA_MODEL.md](../docs/DATA_MODEL.md)
- Architecture: [../docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md)

Shared modules (pure TS, no React): `@home-money/backend/money`, `/dates`, `/locale` (country presets + `resolvePrefs`), plus `/design` tokens and `/i18n/en.json`. Money is `bigint` minor units; dates are `YYYY-MM-DD` strings. The Supabase CLI (v3) is a devDependency and uses `supabase/config.jsonc`.

```bash
pnpm --filter @home-money/backend db:start     # supabase start (Docker)
pnpm --filter @home-money/backend db:reset     # migrations + seed
pnpm --filter @home-money/backend db:types     # regenerate src/database.types.ts
pnpm --filter @home-money/backend test         # Vitest (src)
pnpm --filter @home-money/backend test:db      # pgTAP
pnpm --filter @home-money/backend test:coverage   # Vitest + coverage
pnpm --filter @home-money/backend typecheck
```

## Dev seed users (DEV ONLY)

`supabase/seed.sql` creates the fictional **Example Family** (3 months of fake transactions). These accounts exist only in the local stack — never create them anywhere real. Password for all: `password123`.

| Email | Role |
|---|---|
| `lakshmi@example.com` | admin |
| `ravi@example.com` | member |
| `arun@example.com` | member |
| `priya@example.com` | member |

(plus a login-less managed member, "Paati").

## Data layer (`@home-money/backend/supabase`, `/api`)

Pure TypeScript over `@supabase/supabase-js`; web and app create their own clients (`@supabase/ssr` / `supabase-js`) and pass them in. All `*_minor` money values are converted from PostgREST JSON numbers to `bigint` at this boundary, and inputs take `bigint`. Failures throw `ApiError` with a stable `code`.

```bash
pnpm --filter @home-money/backend test:integration   # needs the local stack: db:start && db:reset
```

Integration tests sign in as the seed users with the local publishable key (override with `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`).
