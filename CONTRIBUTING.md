# Contributing to Home Money

Thanks for helping. Home Money is a small, calm family money tracker. The bar for changes is: **correct money numbers, private by default, free to run, simple to use.**

## Before you start

1. Read [AGENTS.md](AGENTS.md) — it holds the non-negotiable rules (money as integer minor units, household timezone, RLS on every table, i18n for all copy, design "not allowed" list, performance rules).
2. Check scope in [docs/PRODUCT.md](docs/PRODUCT.md) § Out of scope. Features not listed in PRODUCT / WEB / MOBILE docs need a docs change (and a short discussion in an issue) first.
3. For bigger technical choices, add an ADR in [docs/decisions/](docs/decisions/).

## Local setup

Requirements: Node.js 24 LTS, pnpm (via `corepack enable`), Docker (local Supabase needs ~2 GB RAM). Optional for Android builds: JDK 17 + Android SDK (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

```bash
pnpm install
pnpm --filter @home-money/backend db:start     # local Supabase in Docker
pnpm --filter @home-money/backend db:reset     # migrations + Example Family seed
pnpm --filter @home-money/backend exec supabase status -o env   # URL + publishable key
# copy those into web/.env.local and app/.env.local (see the .env.example files)
pnpm dev
```

Dev logins (fake **Example Family**, local only): `lakshmi@example.com` (admin), `ravi@`, `arun@`, `priya@example.com` — password `password123`.

## Checks (must pass before a PR)

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @home-money/backend test:db            # pgTAP, if SQL changed (includes perf tests)
pnpm --filter @home-money/backend test:integration   # API against local Supabase
pnpm --filter web build && pnpm --filter web check:bundle --routes
pnpm --filter web test:e2e                           # Playwright, if a web flow changed
```

Lefthook runs Biome on commit and typecheck on push.

## Rules of thumb

- **Money:** `bigint` minor units in `*_minor` columns; convert only with `@home-money/backend/money`. Transfers are never income + expense.
- **Database:** never edit an applied migration — add a new one; every table/policy/RPC gets pgTAP tests; regenerate types with `db:types`.
- **Data access:** one round trip per screen (RPCs for summaries), name your columns, keyset pagination.
- **UI:** design tokens only, no gradients / purple / glow / emoji icons, light + dark, works at 360px, never color-only meaning.
- **Copy:** all strings in `backend/src/i18n/en/<area>.json` (ICU syntax) with the Tamil equivalent in `backend/src/i18n/ta/` — parity is tested.
- **Dependencies:** pin exact versions; explain new ones in the PR; big ones need an ADR.

## Privacy

Never commit real family data — not in code, seeds, fixtures, screenshots, docs or commit messages. Use the Example Family seed or `@home-money/backend/testing` factories. `docs/private/` is gitignored for a reason.

## Commits & PRs

Conventional Commits (`feat(web): …`, `fix(backend): …`, `docs: …`, `test(app): …`). Small PRs, one concern each, CI green.

## License

By contributing you agree your contributions are licensed under the [MIT License](LICENSE).
