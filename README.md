# Home Money

A simple family money tracker. Every member logs what they earn and spend from their phone or the web, and the family sees **where the money goes**, what is owed, what is owned, and what to decide next.

> Built for one real Indian household first (multiple earners, irregular income, EMIs, gold loans, rent income, mostly UPI + some cash). Designed so it can be open-sourced later.

## Why

Salary comes in, and by month-end it's gone — and nobody can say where. Home Money makes every rupee visible:

- **Log in seconds** — big keypad, category chips, done.
- **See the month** — money in, money out, by category and by person.
- **Track debts** — home loan, gold loans, EMIs, money owed to friends, with progress bars.
- **Know your net worth** — property, gold, savings, investments.
- **Decide with numbers** — "If we put ₹10k/month extra on the gold loan, when is it closed?"

## Repository layout

```
home-money/
├── web/        Next.js website (desktop-first) → Cloudflare Workers via OpenNext
├── app/        Expo React Native mobile app → Android APK
├── backend/    Supabase (migrations, RLS, pgTAP tests, edge functions)
│               + shared TypeScript package (DB types, zod schemas, money math)
├── docs/       Product, design, architecture, data model, plans
├── AGENTS.md   Rules for AI coding agents and contributors
└── README.md
```

## Tech stack (summary)

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Web | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Recharts |
| Mobile | Expo SDK 58 · React Native · Expo Router · NativeWind · gifted-charts |
| Backend | Supabase (Postgres, Auth, RLS, pg_cron, Edge Functions) |
| Data | supabase-js + generated types · TanStack Query · zod · react-hook-form |
| Hosting | Cloudflare Workers (OpenNext) · Supabase Free · APK via GitHub Releases |
| Testing | Vitest · Playwright · pgTAP · jest-expo + RNTL · Maestro |
| Quality | Biome · TypeScript strict · GitHub Actions CI |

Everything runs on **free tiers**. Full details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documentation

| Doc | What's inside |
|---|---|
| [docs/PRODUCT.md](docs/PRODUCT.md) | Problem, users, features, scope, success measures |
| [docs/DESIGN.md](docs/DESIGN.md) | Shared design system: brand, tokens, components, charts, what's not allowed |
| [web/DESIGN.md](web/DESIGN.md) · [app/DESIGN.md](app/DESIGN.md) | Web and mobile layouts & screens |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Tech stack, monorepo, data flow, auth, security |
| [docs/SETTINGS.md](docs/SETTINGS.md) | Household settings & personal preferences (timezone, currency, formats…) |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Tables, RLS policies, views, money rules |
| [docs/WEB.md](docs/WEB.md) | Website pages and what each is for |
| [docs/MOBILE.md](docs/MOBILE.md) | Mobile screens, navigation, notifications |
| [docs/TESTING.md](docs/TESTING.md) | Test strategy and tools per layer |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Free-tier hosting, APK builds, environments |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phased build plan |
| [SESSION.md](SESSION.md) | Where work stopped + how to resume |
| [docs/decisions/](docs/decisions/) | Architecture decision records (ADRs) |

`docs/private/` holds the real family profile and is **gitignored** — never commit it.

## Quick start

> The apps are not scaffolded yet — see [docs/ROADMAP.md](docs/ROADMAP.md) Phase 0. Planned commands:

```bash
pnpm install
pnpm --filter backend db:start      # local Supabase (Docker)
pnpm dev                            # web + app + backend in parallel (Turborepo)
pnpm test                           # all unit tests
pnpm test:e2e                       # Playwright
pnpm --filter backend test:db       # pgTAP
```

## License

TBD (MIT planned if open-sourced).
