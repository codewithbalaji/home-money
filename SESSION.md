# SESSION.md — Handoff

Where we stopped and how to continue on another machine.
**Last updated:** 2026-12-01 · **Stopped at:** docs complete, before Phase 0.

## How to resume

1. Copy the **whole `home-money/` folder** to the new machine, including `docs/private/`.
   `docs/private/` is **gitignored**, so it will NOT come along through git — copy it by hand (USB, cloud drive, `scp`).
2. Open Claude Code in `home-money/` and say:
   > Read SESSION.md and AGENTS.md, then continue from "Next steps".
3. Answer the open questions below first.

## Status

| Area | State |
|---|---|
| Product & planning docs | ✅ Done (`docs/`) |
| Design system | ✅ Done — `docs/DESIGN.md` (shared), `web/DESIGN.md`, `app/DESIGN.md` |
| Settings spec | ✅ Done — `docs/SETTINGS.md` |
| Data model | ✅ Done — `docs/DATA_MODEL.md` |
| Roadmap | ✅ Done — `docs/ROADMAP.md` (Phase 0 → 4) |
| Code | ❌ Not started — `web/`, `app/`, `backend/` contain only README/DESIGN |
| Git | `git init` done on `main`, **nothing committed yet** |

## Decisions already made (don't re-ask)

- Name **home-money**; monorepo with `web/`, `app/`, `backend/`, `docs/` (pnpm + Turborepo).
- Stack: Next.js 16 + OpenNext → Cloudflare Workers · Expo SDK 58 (Android APK, sideloaded) · Supabase Free · Vitest, Playwright, pgTAP, jest-expo, Maestro · Biome.
- Each family member has their own login (Google or email/password); invite codes; managed members.
- Real family data only in `docs/private/` (gitignored); public docs/seeds use the fake "Example Family".
- English first, i18n ready, Tamil later.
- Money as `bigint` minor units (`*_minor`); country/currency/timezone/formats are settings with India defaults.
- Brand: **ink blue `#1F3A5F`**, solid colors, **no gradients / purple / glow / AI-looking UI**. Same brand on web & app.
- UI reference images (`docs/private/design-refs/`) are for visual quality only — build only what PRODUCT/WEB/MOBILE docs list.
- Build in phases per `docs/ROADMAP.md`.
- **GitHub:** `git@github.com:codewithbalaji/home-money.git`, pushed via SSH host alias `github-personal` (remote: `git@github-personal:codewithbalaji/home-money.git`). Repo-local git author: `Balaji D` with the user's personal email (set via `git config user.email` in this repo — re-set it on a new clone; the machine's global identity is a work account).
- **Agents:** orchestrator = Claude Opus 5.5 (main session); all spawned sub-agents = **Claude Sonnet 5.5** (`model: "sonnet"`). Run as many as the machine handles.

## Open questions (ask the user before Phase 0)

1. **Scope of the first run:** Phase 0 then review (suggested), or Phase 0 + Phase 1?
2. **Android APK:** install JDK 17 + Android SDK on the new machine (suggested), or skip APK and use Expo Go for now?
3. **Cloud:** keep local Supabase (Docker) until end of Phase 1 (suggested), or connect Supabase cloud + Cloudflare now?

## New machine checklist

Verify before starting (on the old laptop these were the gaps):

- [ ] Node.js 24 LTS + pnpm 9+ (`corepack enable`)
- [ ] Docker running (local Supabase needs ~2 GB RAM)
- [ ] Supabase CLI and Wrangler — install as **project devDependencies** (the old laptop had broken Windows-npm copies on PATH under WSL)
- [ ] JDK 17 + Android SDK (`ANDROID_HOME`) — if building APKs
- [ ] SSH key for the personal GitHub account + `github-personal` host alias in `~/.ssh/config`; repo-local `git config user.name/user.email` set to the personal identity
- [ ] ≥ 8 GB RAM recommended for parallel agents + Supabase + builds

## Next steps

1. Answer the open questions.
2. Run **Phase 0** from `docs/ROADMAP.md` with Sonnet sub-agents, roughly:
   - Root tooling: pnpm workspace, Turborepo, Biome, `tsconfig.base.json`, Lefthook, `.env.example`s, CI workflow files.
   - `backend/`: `supabase init`, `@home-money/backend` package (money, dates, locale presets, design tokens) + Vitest tests.
   - `web/`: Next.js 16 + Tailwind 4 + shadcn/ui + OpenNext config; token-based theme; hello page; Playwright skeleton.
   - `app/`: Expo SDK 58 + Expo Router + NativeWind; tokens; hello screen; jest-expo; first APK if SDK installed.
   - Verify: `pnpm lint && pnpm typecheck && pnpm test`, `supabase start` + `supabase test db`.
3. Commit Phase 0 on branch `phase-0`, push to `origin`, review with the user, then Phase 1.

## Family context

All real details, and the open real-world questions (loan details to collect, who gets a login), are in `docs/private/family-profile.md` — never copy them into committed files.
