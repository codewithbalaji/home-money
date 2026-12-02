# app — Home Money Android app

Expo SDK 58 · React Native · Expo Router · NativeWind · TanStack Query · built as a sideloaded APK.

- Screens plan: [../docs/MOBILE.md](../docs/MOBILE.md)
- Design: [DESIGN.md](DESIGN.md) (this app) + [../docs/DESIGN.md](../docs/DESIGN.md) (shared system)
- APK build: [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md#android-apk)

> Phase 0: scaffolded and run with **Expo Go** for now (`pnpm --filter app start`, scan the QR code). APK builds (`eas.json`, `preview`/`production` profiles) come later; they need JDK 17 + Android SDK.

Stack notes: NativeWind 4.2.7 + Tailwind 3.4 (colours are CSS variables filled from `@home-money/backend/design` in `lib/theme.ts`), i18next with `@home-money/backend/i18n`, Inter via `@expo-google-fonts/inter`. TypeScript 7 (catalog) and React 19.3.1 (catalog) are excluded from `expo install --check` on purpose. Tests live in `__tests__/` (not `app/`, which is the routes dir).

```bash
pnpm --filter app start                               # Expo dev server
pnpm --filter app test                                # jest-expo
maestro test .maestro                                 # e2e on emulator
eas build --local -p android --profile production     # APK
```

## Supabase connection

Copy `.env.example` to `.env.local` (gitignored). Values come from `pnpm --filter @home-money/backend exec supabase status -o env` (`API_URL` -> `EXPO_PUBLIC_SUPABASE_URL`, `PUBLISHABLE_KEY` -> `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Only the publishable key ever goes in the app.

| Where the app runs | `EXPO_PUBLIC_SUPABASE_URL` |
|---|---|
| iOS simulator / web | `http://127.0.0.1:54321` |
| Android emulator | `http://10.0.2.2:54321` |
| Phone on the LAN (Expo Go) | `http://<PC LAN IP>:54321` (WSL2: use the Windows host IP; allow port 54321 through the firewall) |

Google sign-in uses PKCE with the `homemoney://` scheme: add `homemoney://**` (and the Expo Go `exp://` URL while testing) to the Supabase redirect allow-list and configure the Google provider.

## Structure

- `app/` routes: `(auth)`, `(onboarding)`, `(tabs)` (Home, Report, Plan, Settings + center FAB), `add` (Quick Add modal), `history`, `transaction/[id]`. Route guard: `lib/auth/route.ts` (`resolveRoute`) used in `app/_layout.tsx`.
- `lib/` providers and helpers: `query.tsx` (persisted TanStack cache), `settings.tsx` (`useSettings().money/date`), `theme-provider.tsx`, `auth/`, `quick-add/` (data seam; mock source today).
- `components/` UI kit (tokens only).
