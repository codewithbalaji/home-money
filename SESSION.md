# SESSION.md — Handoff

Where we stopped and how to continue on another machine.
**Last updated:** 2026-12-01 · **Stopped at:** Phase 0 scaffolded on branch `phase-0`, awaiting user review.

## How to resume

1. Clone the repo, then copy `docs/private/` by hand (it is gitignored). Re-set repo-local `git config user.name/user.email` to the personal identity.
2. `pnpm install` (pnpm 12, Node 24). Docker running for Supabase.
3. Open Claude Code in `home-money/` and say:
   > Read SESSION.md and AGENTS.md, then continue from "Next steps".

## Status

| Area | State |
|---|---|
| Docs | ✅ `docs/` (product, design, settings, data model, roadmap…) |
| Root tooling | ✅ pnpm 12 workspace + catalog, Turborepo, Biome 2.6, TS 7.0.2, Lefthook, `.github/workflows/ci.yml` |
| `backend/` | ✅ Supabase CLI (devDep) + `supabase/config.jsonc` (CLI 3.x generates jsonc, not toml); pgTAP RLS-enabled test; `@home-money/backend` exports `./design`, `./i18n/en.json`, `./money`, `./dates`, `./locale` (47 Vitest tests, ~100% coverage). Money = `bigint` minor units in TS too. No migrations yet. |
| `web/` | ✅ Next 16.4 + Tailwind 4 + hand-written shadcn button/card + next-intl + next-themes; tokens mirrored in `app/globals.css` with a drift test; OpenNext build OK (~893 KiB gzip). Not deployed. |
| `app/` | ✅ Expo SDK 58 + Expo Router + NativeWind 4.2.7 (Tailwind 3.4) + i18next; jest-expo test; android export OK; expo-doctor 20/20. No APK, no icons/splash yet. |
| Phase 0 open items | Cloudflare deploy, Supabase cloud project, first APK — all deferred by user choice |

## Decisions already made (don't re-ask)

- Name **home-money**; monorepo `web/`, `app/`, `backend/`, `docs/` (pnpm + Turborepo).
- Stack: Next.js 16 + OpenNext → Cloudflare Workers · Expo SDK 58 (Android APK, sideloaded) · Supabase Free · Vitest, Playwright, pgTAP, jest-expo, Maestro · Biome.
- Each family member has their own login (Google or email/password); invite codes; managed members.
- Real family data only in `docs/private/` (gitignored); public docs/seeds use the fake "Example Family".
- English first, i18n ready, Tamil later.
- Money as `bigint` minor units (`*_minor`); country/currency/timezone/formats are settings with India defaults.
- Brand: **ink blue `#1F3A5F`**, solid colors, **no gradients / purple / glow / AI-looking UI**.
- Build in phases per `docs/ROADMAP.md`.
- **2026-12-01 run choices:** Phase 0 then review; skip APK and use Expo Go for now; local Supabase (Docker) only until end of Phase 1; git remote left as `git@github.com:codewithbalaji/home-money.git`.
- NativeWind stays on 4.x until v5 is stable (v5 = Tailwind 4).
- **Agents:** orchestrator = Claude Opus 5.5; sub-agents = Claude Sonnet 5.5 (`model: "sonnet"`).

## Known machine gaps (this WSL laptop)

- Playwright system libs installed (2026-12-01); `pnpm --filter web test:e2e` passes. On a new machine: `sudo apt install libnspr4 libnss3 libasound2t64`.
- No JDK 17 / Android SDK (APK builds).
- No `github-personal` SSH alias (current key works).

## Next steps

1. User reviews Phase 0 on branch `phase-0` (open a PR or merge to `main`). CI has not yet run on GitHub — check the first run.
2. Before/with the first Phase 1 migration: add the perf-test dataset + `90_perf_*.test.sql` pattern, and the web bundle-size check to `ci.yml` (rules in ARCHITECTURE.md § 7, TESTING.md § Performance — docs updated 2026-12-01, CI not yet).
3. Phase 1 per `docs/ROADMAP.md`: migrations (households, members, invites, wallets, categories, transactions) + RLS + pgTAP first, then auth/onboarding, Quick Add, lists, overview, settings.

## Family context

All real details are in `docs/private/family-profile.md` — never copy them into committed files.
