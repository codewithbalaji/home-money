# SESSION.md — Handoff

Where we stopped and how to continue on another machine.
**Last updated:** 2026-12-01 · **Stopped at:** all phases (0–4) built and tested locally on branch `phase-1`; production rollout needs the owner's accounts.

## How to resume

1. Clone the repo, then copy `docs/private/` by hand (gitignored). Set repo-local `git config user.name/user.email` to the personal identity.
2. `pnpm install` (pnpm 12, Node 24), Docker running.
3. `pnpm --filter @home-money/backend db:start && pnpm --filter @home-money/backend db:reset`, then copy URL + publishable key from `supabase status -o env` into `web/.env.local` and `app/.env.local`.
4. Open Claude Code in `home-money/` and say:
   > Read SESSION.md and AGENTS.md, then continue from "Next steps".

## Status

| Area | State |
|---|---|
| Backend | ✅ All tables from DATA_MODEL + RLS; RPCs for every report; Edge Functions `send-reminders`, `delete-account`; pg_cron jobs (reminders every 15 min, household purge daily); idempotent writes for offline replay. 480 pgTAP (incl. perf on 100k rows), 145 Vitest, 32 integration tests. |
| Web | ✅ Every page in WEB.md: auth, onboarding, Overview (all blocks), Transactions (filters, search, edit/undo, CSV), 9 reports, Bills, Loans (+ what-if), Plan (budgets, goals, 4 calculators), Net worth, all Settings incl. data export/import/backup and deletion flows. English + Tamil. Every route ≤ 200 KB first-load JS; worker 2.37 MiB / 3 MiB. 118 Vitest + ~190 Playwright (+axe) tests. |
| App | ✅ Every screen in MOBILE.md: auth/join/onboarding, Home, Quick Add (keypad, decimals), History (search, swipe delete/undo), Report (expenses/income/trend/net worth), Plan (bills, loans, budgets, goals), Settings (all), push notifications, app lock, offline queue, English + Tamil, icon/splash, update banner. 192 jest tests; Android export + expo-doctor OK. **Not yet run on a real device.** |
| CI | `.github/workflows/ci.yml` (lint, typecheck, unit, pgTAP, integration, bundle size, Playwright), `deploy-web.yml`, `db-migrate.yml`, `keepalive.yml` — deploy workflows skip until secrets exist. CI has not run on GitHub yet (no PR opened). |
| Git | Branch `phase-1` pushed (contains phase-0). `main` has only the docs commit. |

## Decisions already made (don't re-ask)

- Name **home-money**; monorepo `web/`, `app/`, `backend/`, `docs/` (pnpm + Turborepo). MIT license © 2026 Balaji D.
- Stack: Next.js 16 + OpenNext → Cloudflare Workers · Expo SDK 58 (Android APK, sideloaded) · Supabase Free · Vitest, Playwright, pgTAP, jest-expo, Maestro · Biome · TS 7.
- No custom API server: web reads in Server Components / writes via Server Actions; app calls Supabase directly; secrets in Edge Functions (ADR 0002 amended). Performance rules: ARCHITECTURE.md §7.
- Money as `bigint` minor units end-to-end (TS too). Settings with India defaults.
- Brand ink blue `#1F3A5F`, no gradients/purple/glow. NativeWind 4.x (v5 not stable yet). Charts: Recharts (web, lazy), plain Views/SVG (app).
- i18n: ICU JSON per area in `backend/src/i18n/{en,ta}/` — Tamil parity is tested.
- Real family data only in `docs/private/`; seed = fake Example Family (`lakshmi@example.com` / `password123`, local only).
- Agents: orchestrator Opus 5.5; sub-agents Sonnet 5.5.

## Known gaps / follow-ups

- Real-device testing of the app (Expo dev build or APK): offline queue, Tamil font switch, lock screen, push.
- Remote push needs `eas init` (projectId) + FCM credentials; Expo Go can't receive remote push.
- Web transaction list still uses its own query (needs member avatar emoji + 500-row CSV paging) instead of `listTransactions({q})`.
- Cloudflare worker is at 2.37 MiB of 3 MiB — watch server-side deps.
- History scrub: confirm no real family data ever entered git history (`git log -p | grep -i <real names>` using `docs/private/family-profile.md`).
- Screenshots for README/open-source not taken yet.
- APK proof build works (`cd app && npx expo prebuild -p android && cd android && ./gradlew assembleRelease` with `JAVA_HOME=~/.local/android/jdk17`, `ANDROID_HOME=~/.local/android/sdk`) → `app/android/app/build/outputs/apk/release/app-release.apk` (104 MB universal, debug-signed, local Supabase URL). For the family build: restrict ABIs to `arm64-v8a,armeabi-v7a` (≈⅓ size, via `expo-build-properties` / `reactNativeArchitectures`), production `EXPO_PUBLIC_SUPABASE_*`, release keystore.
- Web e2e for account deletion needs the Edge Function served locally (`pnpm --filter @home-money/backend exec supabase functions serve`); CI's e2e job should start it too.

## Phone preview (in progress, 2026-12-01)

Owner switched WSL to mirrored networking so a phone on the same Wi-Fi can reach the dev servers. After the restart, the next session should:
1. Start Docker + `pnpm --filter @home-money/backend db:start` (seed already loaded; `db:reset` if needed).
2. Find the PC's Wi-Fi IP (`ip -4 addr` in mirrored mode shows it) and set `EXPO_PUBLIC_SUPABASE_URL=http://<LAN-IP>:54321` in `app/.env.local` (keep the publishable key).
3. Start web: `pnpm --filter web exec next dev --port 3000` → http://localhost:3000.
4. Start app: `cd app && npx expo start --lan` → owner scans the QR in Expo Go (SDK 58). Push + some native features don't work in Expo Go.
5. If the phone can't connect: Windows firewall / Hyper-V firewall rule for ports 8081 and 54321.
Demo logins: lakshmi@example.com (admin), ravi@, arun@, priya@example.com — password `password123`.

## Next steps (owner actions — see `docs/DEPLOYMENT.md` checklist)

1. Review branch `phase-1`, open a PR to `main` so CI runs, merge.
2. Supabase cloud project (Mumbai) → `supabase link` + `db push` + deploy functions; enable Google provider; set redirect URLs; Vault secrets `reminders_url` / `reminders_secret`; `REMINDERS_SECRET`.
3. Cloudflare: API token + account id → GitHub secrets → `deploy-web.yml` deploys on push to `main`.
4. Android: `eas init` (projectId), create release keystore **outside the repo**, build signed APK with production `EXPO_PUBLIC_SUPABASE_*`, publish to GitHub Releases as `vX.Y.Z`.
5. Family rollout (Phase 1 exit: all 4 log daily for 2 weeks).
