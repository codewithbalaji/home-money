# 0005 — Sideloaded APK built locally

**Status:** Accepted · 2026-12-01

## Context
App is for one family (Android phones). Play Store costs a one-time fee and needs review; EAS cloud builds have limited free minutes.

## Decision
Build release APKs locally (`eas build --local` or Gradle) and publish on GitHub Releases. Optional EAS Update for JS-only fixes.

## Consequences
- Family must allow "Install unknown apps" once.
- Keystore must be backed up safely; losing it forces reinstall.
- Need an in-app "update available" check against the latest release.
