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
