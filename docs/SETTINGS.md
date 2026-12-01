# Settings & Preferences — Home Money

Two levels:

| Level | Who changes it | Applies to | Stored in |
|---|---|---|---|
| **Household settings** | Admin | Everyone in the family; money math & reports | `households`, `household_settings` |
| **My preferences** | Each member, for themselves | How the app looks/behaves for that person | `member_preferences` |

**Resolution order** for anything that exists at both levels: **my preference → household setting → country preset → app default.**
Implemented once in `@home-money/backend/locale` as `resolvePrefs()`; web and app read it via a `useSettings()` hook.

## 1. Country presets

Picking a country during onboarding fills sensible defaults. Every value can be changed afterwards.

| Setting | 🇮🇳 India (default) | 🇺🇸 United States | 🇬🇧 United Kingdom | 🇦🇪 UAE |
|---|---|---|---|---|
| Currency | INR `₹` (2 decimals) | USD `$` | GBP `£` | AED `د.إ` |
| Timezone | Asia/Kolkata | America/New_York | Europe/London | Asia/Dubai |
| Locale | en-IN | en-US | en-GB | en-AE |
| Date format | DD/MM/YYYY | MM/DD/YYYY | DD/MM/YYYY | DD/MM/YYYY |
| Time format | 12-hour | 12-hour | 24-hour | 12-hour |
| Number system | Indian (1,25,000 · L/Cr) | International | International | International |
| Financial year starts | April | January | April | January |
| Week starts | Monday | Sunday | Monday | Monday |
| Gold unit | Sovereign (8 g) | Gram | Gram | Gram |

Presets live in `backend/src/locale/presets.ts`. More countries = add a row there (open-source friendly).

## 2. Household settings (admin only)

| Setting | Options | Default (IN) | Effect |
|---|---|---|---|
| Household name | text | "Our Home" | Shown in header |
| Country | ISO country list | India | Fills defaults below |
| **Currency** | ISO 4217 list | INR | Symbol, decimals for all amounts. **Locked after the first transaction** (no conversion); to change, export & start a new household. |
| **Timezone** | IANA list (searchable) | Asia/Kolkata | What "today" and "this month" mean; reminder times |
| Default language | English (Tamil later) | English | Default for new members |
| Financial year start | Jan–Dec | April | Yearly reports, "this FY" filters |
| Week starts on | Sun / Mon / Sat | Monday | Weekly views, calendars |
| Month cycle starts on | day 1–28 | 1 | Lets "month" = salary-to-salary (e.g. 25th → 24th) for dashboard & budgets |
| Gold unit | gram / sovereign / tola | sovereign | Display of gold quantities (stored in grams) |
| Gold rate (22K / 24K per g) | amount + date | empty | Gold asset value; shows "rate updated 12 days ago" |
| Personal spend visibility | everyone / admins / only self | everyone | Who sees each member's personal-category spends (totals always count) |
| Note required above | amount or off | off | Quick Add asks for a note for big spends |
| Default reminder time | time | 9:00 PM | Daily nudge default for members |

## 3. My preferences (every member)

### Display
| Preference | Options | Default |
|---|---|---|
| Language | English (Tamil in Phase 4) | household default |
| Date format | `01/12/2026` · `01-12-2026` · `1 Dec 2026` · `12/01/2026` · `2026-12-01` | from country |
| Time format | 12-hour (9:00 PM) · 24-hour (21:00) | from country |
| Number style | Indian `1,25,000` · International `125,000` | from country |
| Short amounts in charts/tiles | on (`₹1.25L`) · off (`₹1,25,000`) | on |
| Theme | System · Light · Dark | System |
| Text size | follows phone/browser setting (no in-app setting; layouts must support 200%) | — |

### Quick Add defaults
| Preference | Options | Default |
|---|---|---|
| Default wallet | my wallets | my first bank/UPI wallet |
| Default payment method | UPI · Cash · Card · Bank transfer | UPI |
| Open app on (mobile) | Home · Quick Add · History | Home |
| Haptic feedback (mobile) | on/off | on |

### Privacy & security
| Preference | Options | Default |
|---|---|---|
| Hide amounts | on/off — shows `₹ •••` until tapped (useful in public) | off |
| App lock (mobile) | None · Fingerprint/Face · PIN | None |
| Lock after | immediately · 1 min · 5 min | 1 min |

### Notifications
| Preference | Options | Default |
|---|---|---|
| Daily "log your spends" nudge | on/off + time | on, household default time |
| Bill & EMI reminders | on/off (days before is set per bill) | on |
| Loan due / gold auction warnings | on/off | on |
| Monthly summary | on/off | on |
| Quiet hours | from–to | 10:30 PM – 7:00 AM |

### Account
- Display name, avatar emoji, color
- Email, change password, linked Google account
- Sign out / sign out of all devices
- Delete my account (managed members' data stays with the household)

## 4. Household data & admin tools

| Tool | Who |
|---|---|
| Members: add, invite code, change role, mark managed, deactivate | admin |
| Wallets: add, rename, archive, set opening balance | everyone (own) / admin (all) |
| Categories: add, rename, icon, reorder, hide | everyone |
| Export: CSV (transactions) and full JSON backup | everyone |
| Delete household (type name to confirm, 7-day grace) | admin |

## 5. Rules for developers

- **No hard-coded locale values** (`₹`, `INR`, `en-IN`, `Asia/Kolkata`, `DD/MM`) outside `locale/presets.ts`.
- Money: `formatMoney(minor, { currency, numberSystem, compact })`. Dates: `formatDate(date, prefs)`, `formatTime(time, prefs)`.
- "Today" = `todayIn(household.timezone)`, never `new Date()` alone. Month range = `cycleRange(date, cycle_start_day, timezone)`.
- Store canonical values: money in minor units, gold in grams, dates as `date`, times as `time` in household timezone.
- Changing timezone/cycle day only changes how data is grouped — never rewrites stored data.
- Settings changes apply instantly (optimistic update) and sync to the member's other devices.
- Mobile caches resolved prefs so the app opens with the correct formats offline.

## 6. Where in the UI

- **Web:** `/settings/*` sub-pages — see [WEB.md](WEB.md#settings-settings).
- **Mobile:** More → Settings, with the same sections as grouped lists — see [MOBILE.md](MOBILE.md).
- **Onboarding:** step 1 asks only *Country* (prefills everything) and *Household name*; everything else stays at defaults.
