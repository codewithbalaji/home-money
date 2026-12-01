# Design System — Home Money (shared)

One brand, one set of tokens, one component vocabulary for **web and mobile**.
Platform-specific layout and screens live in:
- [`web/DESIGN.md`](../web/DESIGN.md) — website shell, page layouts, tables, charts on desktop
- [`app/DESIGN.md`](../app/DESIGN.md) — mobile navigation, screens, gestures, Quick Add

**Features come only from [PRODUCT.md](PRODUCT.md).** UI reference images in `docs/private/design-refs/` set a *quality bar* (clean cards, clear hierarchy, readable charts). They are **not** a source of pages, features, colors or options.

## 1. Character

**Calm, honest, practical.** It should feel like a well-made ledger book, not a crypto app. A parent should trust it at a glance; the planner should be able to read real numbers quickly.

## 2. Principles

1. **Numbers are the interface.** Amounts are the largest, clearest thing on every screen.
2. **3 taps to log.** Amount → category → save.
3. **Plain words.** "Money in", "Money out", "Left this month", not "Net cashflow".
4. **Color carries meaning, not decoration.** Brand color = interactive. Green = money in. Red = problem (overdue, over budget, auction soon). Everything else is neutral.
5. **Never color alone.** Always a sign (`+` / `−`), icon or label too.
6. **One primary action per screen.**
7. **Forgiving.** Undo after delete; everything editable later.
8. **Same look on web and mobile** — same tokens, same component names, same words.

## 3. Not allowed (anti-"AI-generated" look)

- ❌ Gradients of any kind (backgrounds, buttons, headers, text, chart fills beyond a flat 10–15% area tint)
- ❌ Purple/violet brand, neon accents, glow shadows, glassmorphism / blur panels
- ❌ "✦ AI insight" sparkle banners, "Pro" upsell chips, fake badges
- ❌ Emoji as UI icons (lucide icons only; members may pick an emoji avatar — that's user content)
- ❌ Oversized radius everywhere / pill-shaped everything
- ❌ Decorative charts with no decision behind them; 3D charts; more than one donut per screen
- ❌ Big empty hero sections, stock illustrations, lorem ipsum, fake sample numbers in production UI
- ❌ Drop shadows on every card — use 1px borders; shadow only for floating layers (menus, dialogs, sheets)
- ❌ Center-aligned body text, all-caps paragraphs, light-grey low-contrast text

## 4. Brand & color tokens

Defined once in `backend/src/design/tokens.ts`; consumed by Tailwind (web) and NativeWind (app). Never use raw hex in components.

### Brand
**Ink blue** — steady, trustworthy, works with both green and red without clashing. Solid fills only.

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary` | `#1F3A5F` | `#9DB8DE` | Primary buttons, active nav, links, focus ring, FAB |
| `primary-hover` | `#172D4A` | `#B5CAE8` | Hover/pressed |
| `primary-soft` | `#E7EDF5` | `#1E2A3A` | Selected row/nav background, chips, toggles |
| `on-primary` | `#FFFFFF` | `#0F1B2D` | Text/icons on `primary` |

### Neutrals
| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#F7F7F5` | `#111315` | Page background (warm off-white, not pure white) |
| `surface` | `#FFFFFF` | `#1A1D21` | Cards, sheets, tables |
| `surface-muted` | `#F0F0EC` | `#22262B` | Inputs, segmented track, table header |
| `border` | `#E3E3DE` | `#2C3036` | Card borders, dividers |
| `text` | `#1A1D23` | `#ECEDEE` | Primary text, **expense amounts** |
| `text-muted` | `#5F6670` | `#9BA1A9` | Labels, meta, axis text (still ≥ 4.5:1) |

### Meaning
| Token | Light | Dark | Use |
|---|---|---|---|
| `income` | `#15803D` | `#4ADE80` | Money in amounts (`+₹30,000`), inflow bars |
| `outflow` | `#9AA3AE` | `#5B636D` | Outflow bars in charts (neutral grey, not red) |
| `warning` | `#B54708` | `#FDB022` | Due in ≤ 3 days, budget ≥ 80% |
| `danger` | `#B42318` | `#F97066` | Overdue, over budget, gold auction ≤ 30 days, destructive buttons |

Expenses are shown in `text` color with a `−` sign — the family's normal spending is not an error.

### Category palette
Muted, distinguishable hues for category icons and charts. Icon sits on the same hue at 12% opacity. Validate color-vision-deficiency separation with the dataviz palette validator when tokens are implemented.

| Token | Hex | Group |
|---|---|---|
| `cat-home` | `#3B6EA8` | Home & bills |
| `cat-food` | `#2F8F6B` | Grocery & food |
| `cat-transport` | `#C27C0E` | Transport |
| `cat-loans` | `#B4533C` | Loans & EMI |
| `cat-education` | `#4A7F99` | Education |
| `cat-personal` | `#C0577A` | Shopping & personal |
| `cat-health` | `#3E9C9C` | Health |
| `cat-functions` | `#8C6A3F` | Functions & gifts |
| `cat-gold` | `#B8901F` | Gold & savings |
| `cat-other` | `#8A9099` | Other |

## 5. Typography

- **Inter** for everything (web + app), `tabular-nums` for all amounts. Noto Sans Tamil added with Tamil support.
- Weights: 400 regular, 500 medium, 600 semibold. No 700+/black.
- Scale (px): `12` caption · `14` small/meta · `16` body (min on mobile) · `18` section title · `22` page title · `28` stat number · `36` hero number.
- Line height 1.4 body, 1.2 numbers/headings. Left-aligned text; amounts right-aligned in lists/tables.

## 6. Shape, space, elevation, motion

- Spacing: 4-pt grid — `4, 8, 12, 16, 24, 32, 48`.
- Radius: `6` inputs/chips/buttons · `10` cards/sheets · `full` only avatars and the mobile FAB.
- Elevation: level 0 = border only (cards, tables). Level 1 = `0 4px 16px rgb(0 0 0 / .08)` for menus, popovers, dialogs, bottom sheets, FAB. Nothing else.
- Icons: lucide, 20px (16px in dense tables), stroke 1.75.
- Touch targets ≥ 48×48 (mobile), ≥ 36×36 (web pointer).
- Motion: 150–200 ms ease-out for sheets/dialogs/toasts only. Respect reduce-motion. No animated number counters.

## 7. Money & date formatting

| Case | Example (India defaults) |
|---|---|
| Full | `₹1,25,000` · `₹149.50` (decimals only when non-zero) |
| Compact (stat tiles, chart axes) | `₹1.25L` · `₹45L` · `₹2.3Cr` |
| Income | `+₹30,000` in `income` |
| Expense | `−₹12,000` in `text` (U+2212 minus) |
| Transfer | `₹200` in `text-muted` with ⇄ icon |
| Gold | `24 g (3 sov)` |
| Date | `1 Dec 2026` / `01/12/2026` per preference |

Output always follows household currency and member preferences ([SETTINGS.md](SETTINGS.md)) via `formatMoney` / `formatDate`. "Hide amounts" renders `₹ •••`.

## 8. Shared components

Same names and props on web (shadcn/ui-based) and app (NativeWind-based).

| Component | Purpose |
|---|---|
| `AmountText` | Money with sign, color rule, size variants, hide-amounts support |
| `AmountKeypad` | 3×4 keypad (1–9, 00, 0, ⌫) for Quick Add |
| `CategoryIcon` | Lucide icon on 12% category tint, 32/40 px rounded-6 square |
| `CategoryPicker` | Grid of `CategoryIcon` + label; frequent first |
| `MemberAvatar` | Initial or chosen emoji on neutral circle; name always nearby |
| `TransactionRow` | Category icon · category + note · member · wallet · amount |
| `StatBlock` | Label · big number · delta vs last period (`↑ 12%` with text "vs Nov") |
| `ProgressBar` | Flat bar, 8px, rounded-full track; label + % text |
| `DueBadge` | Text badge: "Due in 3 days" (warning) · "Overdue" / "Auction in 12 days" (danger) |
| `PeriodPicker` | Month (or cycle) selector with ◀ ▶ |
| `SegmentedControl` | Expense / Income / Move; Expenses / Income |
| `EmptyState` | One sentence + one action. No illustration |
| `ConfirmDialog` | Destructive confirmation (sheet on mobile) |
| `Toast` | Result + Undo |

## 9. Charts (both platforms)

Use a chart only when it answers a question listed in PRODUCT.md.

| Question | Chart |
|---|---|
| Where did the money go? | **Horizontal bars**, sorted, with values. One donut allowed as a summary on the category report, always paired with the list. |
| Saving or losing each month? | Monthly **grouped bars**: in (`income`) vs out (`outflow` grey), net value labels |
| Who spends what? | Horizontal bars per member |
| Which days leak money? | Calendar heatmap, single-hue `primary` ramp |
| When is a debt done? | `ProgressBar` + simple line of outstanding over months |
| Are we getting richer? | Line of net worth by month |

Rules: flat fills (area tint max 12%), no gridlines except light horizontal, axis labels in `text-muted` compact money, values on bars where space allows, tooltip shows exact amount, legend only when > 1 series, every chart has a text/table equivalent for screen readers.
Libraries: Recharts (web), react-native-gifted-charts (app) — both configured from tokens.

## 10. Content & tone

- Short, second person: "Added ₹150 to Snacks." · "EB bill due in 3 days."
- No judgement: "₹5,500 on shopping this month", never "You overspent!".
- Summaries rounded, lists exact.
- i18n-ready: no text in images, allow +30% length (Tamil).

## 11. Accessibility checklist

- [ ] WCAG AA contrast for all token pairs in both themes (token unit test)
- [ ] Icons labelled (`aria-label` / `accessibilityLabel`)
- [ ] Visible focus ring (`primary`, 2px) on web; full keyboard navigation
- [ ] Text scaling to 200% without clipping amounts
- [ ] Screen readers read amounts as "rupees one hundred fifty, expense"
- [ ] axe checks pass in Playwright
