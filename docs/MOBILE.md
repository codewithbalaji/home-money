# Mobile App — Screens Plan (`app/`)

Android-first (sideloaded APK). The phone app is for **fast daily logging** and quick checks. Heavy analysis lives on web, but key views exist here too.

Visual layout: [`app/DESIGN.md`](../app/DESIGN.md). Scope rule: only screens listed here, each tied to [PRODUCT.md](PRODUCT.md).

## Navigation (Expo Router)

Bottom tabs with a center **+** button:

```
 Home   Report   ( + )   Plan   Settings
```

| Tab | Contains |
|---|---|
| **Home** | Left this month, Money in/out, due soon, today's transactions → **History** (full list) |
| **Report** | Expenses / Income / Trend tabs, category bars, member filter, **Net worth** section (Phase 3) |
| **( + )** | Quick Add full-screen modal (also from notification tap and Android app shortcut "Add expense") |
| **Plan** | Loans (incl. gold-loan auction warnings), Goals, Budgets, Bills & EMIs |
| **Settings** | My preferences, household, members, wallets, categories, assets, data — see [SETTINGS.md](SETTINGS.md) |

## Routes

```
app/
  _layout.tsx                 providers (QueryClient, Auth, Theme, i18n)
  (auth)/
    sign-in.tsx
    sign-up.tsx
    join.tsx                  enter invite code
  (onboarding)/
    household.tsx             create or join
    wallets.tsx
    done.tsx
  (tabs)/
    _layout.tsx               BottomTabBar: 4 tabs + center FAB
    index.tsx                 Home
    report.tsx                Report (expenses / income / flow / net worth)
    plan/
      index.tsx               Plan overview (loans, goals, budgets, bills)
      loans/[id].tsx
      goals/[id].tsx
      budgets.tsx
      bills.tsx
    settings/
      index.tsx
      preferences.tsx
      notifications.tsx
      household.tsx           admin
      members.tsx             admin
      wallets.tsx
      categories.tsx
      assets.tsx
  history.tsx                 full transactions list (from Home "All ›")
  add.tsx                     Quick Add (modal)
  transaction/[id].tsx        edit (modal)
```

## Screens

| Screen | Purpose | Phase |
|---|---|---|
| **Sign in / Sign up** | Google button (big) + email/password | 1 |
| **Join** | Enter 6-char invite code | 1 |
| **Onboarding** | Create household / join; set my wallets (Cash, UPI) | 1 |
| **Home** | Left this month + change vs last month, Money in/out, due soon (max 3, Phase 2), today's transactions (Me / Family) | 1 |
| **Quick Add** | Keypad-first entry (see DESIGN.md) — expense / income / move (transfer) | 1 |
| **History** | Day-grouped list, swipe left to delete (undo), tap to edit, filter chips (Me / All, category) | 1 |
| **Report** | Phase 1: Expenses/Income category bars + change vs last month. Phase 2: Trend (6-month in vs out), member filter. Phase 3: Net worth | 1–3 |
| **Plan → Bills** | Upcoming list, mark paid | 2 |
| **Plan → Loans** | Progress cards, gold-loan auction `DueBadge`, record payment | 2 |
| **Plan → Goals & Budgets** | Goal progress; budget rows with used / limit | 3 |
| **Settings → Assets** | Property, gold grams/sovereigns, savings | 3 |
| **Settings** | My preferences (language, date/time format, number style, theme, start screen, hide amounts, app lock, notifications), household settings (admin), sign out — see [SETTINGS.md](SETTINGS.md) | 1 |

## Quick Add — behavior

1. Opens with **amount keypad focused**, kind = Expense.
2. Category chips: **my 6 most frequent** first, then "All".
3. Prefills: today, my default wallet (UPI), me as member.
4. **Move** tab (transfer): from wallet → to wallet (e.g. "Dad – Cash → Priya – Cash ₹200").
5. Save → haptic + toast "Added ₹150 · Snacks" with **Undo**. Stays open with "Add another" option.
6. Templates (Phase 2): one-tap repeats like "Pocket money ₹200 ×2".

## Notifications (expo-notifications + Expo Push)

| Notification | When | Tap opens |
|---|---|---|
| Daily nudge "Log today's spends?" | My nudge time (default 9 PM household time), only if I have no entry today, never in quiet hours | Quick Add |
| Bill due | `remind_days_before` before due | Bills → mark paid |
| Gold loan auction warning | 30, 7, 1 days before `auction_on` | Loan detail |
| Monthly summary | 1st of month 9 AM | Report (last month) |

Members can turn each type on/off in Settings.

## Offline (Phase 4)

- TanStack Query cache persisted → app opens instantly with last data.
- Phase 4: queued mutations when offline, auto-sync on reconnect, pending badge on rows.
- MVP: show "No internet — try again" and keep form state.

## Build & distribution

- `eas.json` profiles: `development` (dev client), `preview` (APK, internal), `production` (APK).
- Build locally for free: `eas build --local -p android --profile preview` (needs JDK 17 + Android SDK in WSL) or `npx expo prebuild && cd android && ./gradlew assembleRelease`.
- Sign with an upload keystore stored **outside the repo** (backed up in a password manager).
- Publish APK to **GitHub Releases**; family installs from link (allow "Install unknown apps").
- JS-only fixes: optional EAS Update (free tier) so no reinstall needed.
- `versionCode` bump each release; in-app "Update available" banner checks latest release tag.

## Device targets

- Android 10+ (API 29+), 360×640 dp minimum, low-RAM devices — keep lists virtualized (FlashList), avoid heavy animations.
