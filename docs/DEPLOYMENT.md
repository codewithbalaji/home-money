# Deployment — Home Money (all free tiers)

| Piece | Service | Plan | Cost |
|---|---|---|---|
| Database, Auth, Edge Functions, Cron | Supabase | Free | ₹0 |
| Website | Cloudflare Workers (via OpenNext) | Workers Free | ₹0 |
| Android app | APK built locally, hosted on GitHub Releases | — | ₹0 |
| Push notifications | Expo Push Service | Free | ₹0 |
| CI/CD | GitHub Actions | Free (2,000 min/mo private; unlimited public) | ₹0 |
| Domain (optional) | `*.workers.dev` subdomain, or own domain later | — | ₹0 / ~₹800/yr |

## Environments

| Env | Supabase | Web | App |
|---|---|---|---|
| **local** | `supabase start` (Docker) | `pnpm --filter web dev` | Expo dev client |
| **production** | Supabase Free project (region: Mumbai `ap-south-1`) | Cloudflare Worker `home-money` | `production` APK |

(Free tier allows 2 projects; keep a second only if a staging env becomes necessary.)

## Environment variables

`.env.example` files are committed; real values never.

| Var | Where | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | web | no |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | web | no (public anon/publishable key) |
| `EXPO_PUBLIC_SUPABASE_URL` | app | no |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | app | no |
| `SUPABASE_SECRET_KEY` | edge functions, CI only | **yes** |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID` | GitHub Actions | **yes** |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub Actions | **yes** |
| `GOOGLE_OAUTH_CLIENT_ID/SECRET` | Supabase dashboard | **yes** |

## Backend (Supabase)

1. Create project (Mumbai region), enable Google provider, set Site URL + redirect URLs (web domain + `homemoney://` app scheme).
2. `supabase link --project-ref <ref>`.
3. Deploy: `supabase db push` (migrations) and `supabase functions deploy`.
4. CI workflow `db-migrate.yml` runs on `main` when `backend/supabase/**` changes, after tests pass.
5. **Backups:** Free plan has no point-in-time restore → weekly GitHub Action runs `supabase db dump --data-only` and stores it **encrypted** (age/gpg) as a private artifact or in a private repo.
6. **Pause prevention:** `keepalive.yml` pings a lightweight endpoint weekly (projects pause after 7 days idle).

## Web (Cloudflare Workers via OpenNext)

```bash
pnpm --filter web build:cf      # opennextjs-cloudflare build
pnpm --filter web preview       # run in local workerd
pnpm --filter web deploy        # opennextjs-cloudflare deploy
```

- Config: `web/wrangler.jsonc` (`compatibility_flags: ["nodejs_compat"]`, recent `compatibility_date`), `web/open-next.config.ts`.
- `deploy-web.yml` deploys on push to `main` after CI passes.
- Watch the **3 MiB** compressed worker limit (free); check size in CI with `wrangler deploy --dry-run --outdir`.
- Optional: Cloudflare Access (free up to 50 users) in front of the site for an extra login wall.

## Android APK

Prereqs (WSL/Linux): JDK 17, Android SDK + build-tools, `eas-cli`.

```bash
cd app
eas build --local -p android --profile production   # → .apk
```

1. Create upload keystore once; store it + passwords in a password manager — **never in git**. Losing it means family must uninstall/reinstall.
2. Bump `version` + `android.versionCode` in `app.config.ts`.
3. Run Maestro flows on emulator.
4. `gh release create app-v1.2.0 home-money-1.2.0.apk` with short changelog.
5. Family installs/updates from the release link.
6. JS-only hotfixes: `eas update --branch production` (free tier) — optional.

## Release checklist

- [ ] CI green (lint, types, unit, pgTAP, Playwright)
- [ ] Migrations pushed before web/app releases that need them
- [ ] Web deployed and smoke-tested
- [ ] APK built, Maestro passed, installed on one real phone
- [ ] Release notes in plain language for family
