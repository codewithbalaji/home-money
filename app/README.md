# app — Home Money Android app

Expo SDK 58 · React Native · Expo Router · NativeWind · TanStack Query · built as a sideloaded APK.

- Screens plan: [../docs/MOBILE.md](../docs/MOBILE.md)
- Design: [DESIGN.md](DESIGN.md) (this app) + [../docs/DESIGN.md](../docs/DESIGN.md) (shared system)
- APK build: [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md#android-apk)

> Not scaffolded yet — see ROADMAP Phase 0.

```bash
pnpm --filter app start                               # Expo dev server
pnpm --filter app test                                # jest-expo
maestro test .maestro                                 # e2e on emulator
eas build --local -p android --profile production     # APK
```
