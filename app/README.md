# app — Home Money Android app

Expo SDK 58 · React Native · Expo Router · NativeWind · TanStack Query · built as a sideloaded APK.

- Screens plan: [../docs/MOBILE.md](../docs/MOBILE.md)
- Design: [DESIGN.md](DESIGN.md) (this app) + [../docs/DESIGN.md](../docs/DESIGN.md) (shared system)
- APK build: [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md#android-apk)

> Phase 0: scaffolded and run with **Expo Go** for now (`pnpm --filter app start`, scan the QR code). APK builds (`eas.json`, `preview`/`production` profiles) come later; they need JDK 17 + Android SDK.

Stack notes: NativeWind 4.2.7 + Tailwind 3.4 (colours are CSS variables filled from `@home-money/backend/design` in `lib/theme.ts`), i18next with `@home-money/backend/i18n/en.json`, Inter via `@expo-google-fonts/inter`. TypeScript 7 (catalog) and React 19.3.1 (catalog) are excluded from `expo install --check` on purpose. Tests live in `__tests__/` (not `app/`, which is the routes dir).

```bash
pnpm --filter app start                               # Expo dev server
pnpm --filter app test                                # jest-expo
maestro test .maestro                                 # e2e on emulator
eas build --local -p android --profile production     # APK
```
