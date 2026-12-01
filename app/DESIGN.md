# Mobile Design — Home Money

Platform layer on top of the shared system in [`docs/DESIGN.md`](../docs/DESIGN.md) (tokens, type, components, chart rules, "not allowed" list). Screens and their purpose: [`docs/MOBILE.md`](../docs/MOBILE.md).

Mobile is for **logging in seconds** and **quick checks**. Built for budget Android phones, one-handed use, and parents who aren't app people.

## 1. Frame

- Design width 360dp; test 360×640 up to 412×915. Safe-area aware.
- Screen padding 16. Section gap 24. Cards: `surface`, 1px `border`, radius 10, padding 16.
- Status bar matches `bg` (no colored headers).
- Body text 16 minimum; amounts 28 (stat) / 36 (hero).

## 2. Navigation

```
┌──────────────────────────────────────┐
│  Home    Report   ( + )   Plan   Settings │
└──────────────────────────────────────┘
```
- Bottom tab bar 64dp, `surface`, top border. Icon 24 + label 12. Active = `primary` icon + label; inactive `text-muted`.
- Center **+**: 56dp circle, solid `primary`, white plus icon, level-1 shadow. Opens Quick Add as a full-screen modal.
- Stack screens: back arrow + title (18 semibold) left; at most one action icon right.

## 3. Screens

### Home
```
┌──────────────────────────────┐
│ Hi, Arun          Dec 2026 ▾ │
│                              │
│ Left this month              │
│ ₹22,400                      │  ← 36, text color
│ ↑ ₹1,800 more than Nov       │
│ ┌────────────┐┌────────────┐ │
│ │ Money in   ││ Money out  │ │
│ │ +₹74,000   ││ −₹51,600   │ │
│ └────────────┘└────────────┘ │
│ Due soon                     │
│ ⚡ EB bill   ₹3,200  in 3 days│
│ ⛓ Gold loan  Auction in 38 d │
│ Today          [Me | Family] │
│ ▢ Grocery          −₹1,250   │
│   Mom · UPI                  │
│ ▢ Tea & snacks       −₹150   │
│           See all →          │
│ Home  Report  (+)  Plan  Settings │
└──────────────────────────────┘
```
Plain background, no hero card. Due soon shows max 3 rows and only if something is due within 7 days.

### Quick Add (most important screen)
```
┌──────────────────────────────┐
│ ✕   [Expense | Income | Move]│
│                              │
│            ₹150              │  ← 36, live as you type
│                              │
│ Frequent                     │
│ ▢Snacks ▢Grocery ▢Petrol ▢Food│
│ ▢Recharge ▢Auto  More ›      │
│                              │
│ Mom · UPI ▾  Today ▾  Note + │
│ ┌──────┬──────┬──────┐       │
│ │  1   │  2   │  3   │       │
│ │  4   │  5   │  6   │       │
│ │  7   │  8   │  9   │       │
│ │  00  │  0   │  ⌫   │       │
│ └──────┴──────┴──────┘       │
│ [         Save ₹150        ] │
└──────────────────────────────┘
```
- Keypad keys 64dp tall, `surface-muted`, radius 6, 22px digits. No system keyboard.
- Category chips: `CategoryIcon` 32 + label; selected = `primary-soft` background + `primary` border.
- Save disabled until amount > 0 and category chosen (Move: from/to wallets).
- After save: toast "Added ₹150 · Snacks — Undo", form resets, stays open.

### Report
```
┌──────────────────────────────┐
│ Report            Dec 2026 ▾ │
│ [ Expenses | Income | Trend ]│
│ Total ₹51,600   ↓ 5% vs Nov  │
│ [All] [Mom] [Dad] [Arun] [Priya]│
│ ▢ Loans & EMI ████████ 14,200│
│ ▢ Grocery     ██████   11,500│
│ ▢ Transport   ███       4,600│
│ ▢ Personal    ██        3,800│
│ …                            │
└──────────────────────────────┘
```
- Expenses/Income: sorted horizontal bars with amounts (tap → transactions for that category).
- Trend: last 6 months in vs out grouped bars.
- Phase 3: Net worth section at the bottom.

### Plan
```
┌──────────────────────────────┐
│ Plan                         │
│ Loans                        │
│ ┌──────────────────────────┐ │
│ │ Gold loan – chain        │ │
│ │ ₹80,000 left of ₹1.5L    │ │
│ │ ████████░░░░░░░░  47%    │ │
│ │ Auction in 38 days       │ │ ← DueBadge (danger)
│ └──────────────────────────┘ │
│ Bills & EMIs                 │
│ EB bill    ₹3,200  in 3 days │
│ Budgets (Phase 3)            │
│ Grocery ₹10,400 / ₹12,000 87%│
│ Goals (Phase 3)              │
└──────────────────────────────┘
```

### Settings
Grouped list (section header 14 medium `text-muted`, rows 56dp with chevron). Sections per [SETTINGS.md](../docs/SETTINGS.md).

## 4. Gestures & feedback

- Swipe left on a transaction → Delete (with Undo toast). No other hidden gestures.
- Pull to refresh on Home, History, Report.
- Haptic: light on keypad press, success on save (setting can turn off).
- Bottom sheets for pickers (wallet, date, month, category "More") — drag handle, max 90% height.

## 5. States

- Loading: skeleton rows; cached data shown first (TanStack Query persistence).
- Offline: banner "No internet — showing saved data"; Quick Add keeps form, retry button.
- Empty: one sentence + one button ("No spends today. Add one").

## 6. Performance

- FlashList for lists; avoid heavy shadows/blur; charts only on Report/Plan.
- Startup to Home < 2s on a mid-range phone with cached data.
