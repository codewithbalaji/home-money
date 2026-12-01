# backend — Supabase + shared package

Two things live here:

1. **`supabase/`** — Supabase project: `config.toml`, SQL migrations, `seed.sql` (fictional Example Family), pgTAP tests, Edge Functions.
2. **`src/`** — workspace package `@home-money/backend` used by `web` and `app`: generated DB types, zod schemas, money & loan math, date helpers, i18n strings, design tokens.

- Data model & RLS: [../docs/DATA_MODEL.md](../docs/DATA_MODEL.md)
- Architecture: [../docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md)

> Not scaffolded yet — see ROADMAP Phase 0.

```bash
pnpm --filter backend db:start     # supabase start (Docker)
pnpm --filter backend db:reset     # migrations + seed
pnpm --filter backend db:types     # regenerate src/database.types.ts
pnpm --filter backend test         # Vitest (src)
pnpm --filter backend test:db      # pgTAP
```
