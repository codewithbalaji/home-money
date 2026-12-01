# Web Design — Home Money

Platform layer on top of the shared system in [`docs/DESIGN.md`](../docs/DESIGN.md) (tokens, type, components, chart rules, "not allowed" list). Pages and their purpose: [`docs/WEB.md`](../docs/WEB.md).

The web is the **planner's desk**: denser than mobile, more tables, more charts — every one tied to a question in PRODUCT.md.

## 1. Layout

```
┌──────────────┬─────────────────────────────────────────────────────────┐
│ Home Money   │ Overview                 [All members ▾] ◀ Dec 2026 ▶ [+ Add] │
│              ├─────────────────────────────────────────────────────────┤
│ Overview     │                                                         │
│ Transactions │                    page content                         │
│ Reports      │               (max width 1280, centered)                │
│ Bills        │                                                         │
│ Loans        │                                                         │
│ Plan         │                                                         │
│ Net worth    │                                                         │
│              │                                                         │
│ Settings     │                                                         │
│ (A) Arun ▾   │                                                         │
└──────────────┴─────────────────────────────────────────────────────────┘
```

| Region | Spec |
|---|---|
| Sidebar | 232px, `surface`, right border. Items: icon + label, 40px tall, radius 6. Active = `primary-soft` background + `primary` text. Settings + profile menu pinned to bottom. Collapses to 64px icons; drawer below 1024px. |
| Page header | Page title (22, semibold) left. Right: member filter, `PeriodPicker`, primary **+ Add** button. Only the controls the page actually uses. |
| Content | 24px padding, 12-column grid, gap 16. Cards: `surface`, 1px `border`, radius 10, padding 20. |
| Breakpoints | ≥1280 two-column card grid · 1024–1279 two-column narrower · 768–1023 single column + drawer · <768 phone layout (mobile patterns, bottom-sheet Quick Add) |

## 2. Page layouts

### Overview
```
┌ Money in ──────┐┌ Money out ─────┐┌ Left ─────────┐
│ +₹74,000       ││ −₹51,600       ││ ₹22,400       │
│ ↑ 3% vs Nov    ││ ↓ 5% vs Nov    ││               │
└────────────────┘└────────────────┘└───────────────┘
┌ Where it went ────────────── View report ┐┌ Due in next 14 days ─────────┐
│ ▢ Grocery        ███████████  ₹11,500    ││ EB bill      ₹3,200  in 3 days│
│ ▢ Loans & EMI    █████████    ₹14,200    ││ Gold loan int ₹1,200  Overdue │
│ ▢ Transport      ████         ₹4,600     ││ Phone EMI    ₹2,200  in 9 days│
│ ▢ Personal       ███          ₹3,800     ││               [Mark paid]     │
└──────────────────────────────────────────┘└───────────────────────────────┘
┌ By member ─────────────────────────────┐┌ Loans ────────────────────────┐
│ Lakshmi ████████  ₹24,300              ││ Gold loan – chain  █████░░ 47%│
│ Arun  ████        ₹9,100               ││ Auction in 38 days            │
└────────────────────────────────────────┘└───────────────────────────────┘
┌ Last 6 months ─────────────────────────────────────── View report ┐
│ grouped bars: in (green) vs out (grey), net labels                │
└───────────────────────────────────────────────────────────────────┘
┌ Recent transactions ─────────────────────────────────── View all ┐
│ table, 8 rows                                                     │
└───────────────────────────────────────────────────────────────────┘
```
Card header: title (18 semibold) left, one text link right ("View report"). No subtitles unless they add information.

### Report pages
Stack: header numbers (`StatBlock` row) → main chart card → data table card. Table always present; chart never without the table. "Export CSV" as secondary button in the page header. Click a bar/row → Transactions filtered.

### Transactions
Full-width table card; filter row above (search, category, member, wallet, kind). Row click opens an edit **side panel** (480px) — the list stays visible.

### Forms (Quick Add, bills, debts)
Dialog 480px for Quick Add; side panel for longer forms. Labels above fields, one column, primary button bottom-right, Cancel as ghost button.

## 3. Tables

- Header `surface-muted`, 13px medium `text-muted`; rows 44px; 1px horizontal dividers only.
- First column: `CategoryIcon` 32px + name. Amount column right-aligned, `tabular-nums`.
- Row hover `bg`; selected `primary-soft`.
- Sticky header; footer row with totals for the current filter.
- Numbers in a table are exact (no compact format).

## 4. Charts on web

Recharts, loaded client-side only. Height 240 (card) / 320 (report). Follow shared chart rules; additionally:
- Tooltip: `surface` with level-1 shadow, exact amount + date/category.
- Hover dims other bars to 40%.
- Axis ticks max 6, compact money.

## 5. Interaction

- Keyboard: Tab order follows visual order; Esc closes dialogs/panels; Enter submits.
- Loading: skeleton blocks matching card layout (no spinners for whole pages).
- Errors: inline message in the card with Retry.
- Toasts bottom-right, 5s, with Undo where relevant.

## 6. Dark mode

Same layout; tokens switch. Charts use dark tokens. Check every page in both themes in Playwright screenshots.
