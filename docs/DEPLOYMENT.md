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
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` | GitHub Actions | **yes** |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub Actions | **yes** |
| `GOOGLE_OAUTH_CLIENT_ID/SECRET` | Supabase dashboard | **yes** |

## Production setup checklist (do once, in this order)

1. **Supabase project.** Create a Free project in Mumbai (`ap-south-1`). Note the project ref, the database password, the URL and the publishable key.
2. **Migrations.** `cd backend && pnpm exec supabase link --project-ref <ref> && pnpm exec supabase db push`. Never seed production (`seed.sql` is dev only). Extensions `pg_cron`, `pg_net` and Vault are available on hosted Supabase; the migrations enable them.
3. **Auth providers** (Dashboard, Authentication):
   - Site URL: `https://<domain>`.
   - Redirect URLs: `https://<domain>/auth/callback` and `homemoney://**` (app deep link). Add `http://localhost:3000/auth/callback` only for development.
   - Google provider: create OAuth client IDs in Google Cloud Console, one **Web** (used by Supabase; paste client ID and secret, authorised redirect URI `https://<ref>.supabase.co/auth/v1/callback`) and one **Android** (package name + SHA-1 of the release keystore; its client ID goes into the app config). Add the web client ID as an allowed client ID in the Supabase Google provider too.
   - Enable email confirmation/OTP as desired; keep "Allow new users to sign up" on.
4. **Edge Function secrets and deploy.**
   ```bash
   supabase secrets set REMINDERS_SECRET=<long random> --project-ref <ref>
   supabase functions deploy --project-ref <ref>      # send-reminders + delete-account
   ```
   `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically. Both functions have `verify_jwt = false` in `config.jsonc` and authenticate themselves (`send-reminders` by shared secret, `delete-account` by calling `auth.getUser` on the caller's token).
5. **Vault secrets for the reminder cron** (SQL editor), see [Reminders](#reminders-push-notifications): `reminders_url` and `reminders_secret` (same value as `REMINDERS_SECRET`). The `purge-households` cron needs no setup (daily 21:30 UTC).
6. **Cloudflare Workers.** Create an API token (Workers Scripts: Edit) and note the account id. First deploy by hand: `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... pnpm --filter web run deploy` (`wrangler login` first). Add the custom domain in the Cloudflare dashboard if wanted.
7. **GitHub repository secrets** (Settings, Secrets and variables, Actions). Workflows skip with a notice when their secrets are missing:

   | Secret | Used by |
   |---|---|
   | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `deploy-web.yml` (push to `main`) |
   | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` | `db-migrate.yml` (push to `main` touching migrations or functions: link, `db push`, functions deploy) |
   | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | `keepalive.yml` |

   Protect `main` and require the `CI` workflow so deploys only follow green builds.
8. **Push notifications.** `cd app && eas init` (writes `extra.eas.projectId`), upload FCM credentials with `eas credentials` (Firebase project, `google-services.json`), then build a development/production APK (Expo Go cannot receive push).
9. **APK signing.** Generate the upload keystore once, keep it and its passwords **outside the repo** (password manager plus an offline backup); losing it forces everyone to reinstall. Register its SHA-1 in the Android Google OAuth client (step 3).
10. **Smoke test:** sign in with Google on web and app, create a household, add a transaction, check `select * from cron.job;` shows `send-reminders` and `purge-households`.

## Backend (Supabase)

1. Follow the checklist above for first-time setup.
2. Later changes: merge to `main`; `db-migrate.yml` applies new migrations and redeploys functions. Manually: `supabase db push` and `supabase functions deploy`.
3. **Backups:** Free plan has no point-in-time restore, so a weekly GitHub Action should run `supabase db dump --data-only` and store it **encrypted** (age/gpg) as a private artifact or in a private repo. The app also offers a JSON export (`export_household`).
4. **Pause prevention:** `keepalive.yml` pings a lightweight endpoint weekly (projects pause after 7 days idle).

### Account and household deletion

- `delete-account` Edge Function (api `deleteMyAccount`): needs no extra secrets. Local test: `supabase functions serve delete-account`, then `curl -X POST -H "Authorization: Bearer <user access token>" http://127.0.0.1:54321/functions/v1/delete-account` (409 `last_admin` when the caller is the last admin of a household with other logins).
- Household deletion has a 7-day grace period (`request_household_deletion`); the `purge-households` pg_cron job purges expired requests daily. Check with `select jobname, schedule from cron.job;` and `select * from cron.job_run_details order by start_time desc limit 5;`.

### Reminders (push notifications)

Edge Function `backend/supabase/functions/send-reminders` decides and sends reminders. `pg_cron` calls it every 15 minutes through `pg_net` (migration `20261201190000_phase2_notifications`). Decision logic is the pure module `backend/src/notifications/plan.ts` (`@home-money/backend/notifications`).

What is sent (household time zone, deduped by `notification_log`): daily nudge in the 15-minute window at the member's nudge time (default `household_settings.default_reminder_time`) only if they have no entry today and not in quiet hours; bill due `remind_days_before` days ahead; gold auction at 30, 7 and 1 days; monthly summary on the 1st (previous calendar month). Bills, auctions and the summary go out from 09:00 (first run not in quiet hours, until 21:00), so a missed run never drops them. Dead Expo tokens (`DeviceNotRegistered`) are deleted. Message text is English, in `plan.ts`.

Setup (hosted project, once):

1. Pick a long random secret and set it on the function: `supabase secrets set REMINDERS_SECRET=<secret>`, then `supabase functions deploy send-reminders` (`verify_jwt` is off in `config.jsonc`; the function checks the secret itself).
2. Store the same secret and the function URL in Vault (SQL editor):
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/send-reminders', 'reminders_url');
   select vault.create_secret('<secret>', 'reminders_secret');
   ```
   Until both exist the cron job is a no-op (this is why local dev is safe). Check runs with `select * from cron.job_run_details order by start_time desc limit 10;` and `net._http_response`.
3. Push needs an EAS project id: run `eas init` in `app/` once (writes `extra.eas.projectId`), then build with `eas build`. Expo Go on Android cannot receive remote push (SDK 53+); use a development or production build. For FCM, add `google-services.json` via EAS credentials (`eas credentials`).
4. Local test: `echo REMINDERS_SECRET=local > backend/supabase/functions/.env`, `supabase functions serve send-reminders --env-file supabase/functions/.env`, then `curl -X POST -H 'x-reminders-secret: local' 'http://127.0.0.1:54321/functions/v1/send-reminders?dry=1'` (`dry=1` lists what would be sent without logging or sending).

`keepalive.yml` needs repo secrets `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.

## Web (Cloudflare Workers via OpenNext)

```bash
pnpm --filter web build:cf      # opennextjs-cloudflare build
pnpm --filter web preview       # run in local workerd
pnpm --filter web deploy        # opennextjs-cloudflare deploy
```

- Config: `web/wrangler.jsonc` (`compatibility_flags: ["nodejs_compat"]`, recent `compatibility_date`), `web/open-next.config.ts`.
- `deploy-web.yml` builds with OpenNext and runs `wrangler deploy` on every push to `main` (skips when its secrets are missing).
- Watch the **3 MiB** compressed worker limit (free); check size in CI with `wrangler deploy --dry-run --outdir`.
- Optional: Cloudflare Access (free up to 50 users) in front of the site for an extra login wall.

## Android APK

Prereqs (WSL/Linux): JDK 17, Android SDK + build-tools, `eas-cli`.

```bash
cd app
eas build --local -p android --profile production   # → .apk
```

1. Create upload keystore once; store it + passwords in a password manager — **never in git**. Losing it means family must uninstall/reinstall.
2. Bump `version` in `app/package.json` (X.Y.Z). `app.config.ts` derives `version` and `android.versionCode` (X*10000 + Y*100 + Z) from it. The in-app "Update available" banner compares the latest release tag (`vX.Y.Z` or `app-vX.Y.Z`) to this version.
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
