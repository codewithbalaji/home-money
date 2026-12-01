# Product — Home Money

## 1. Problem

In many Indian households, several people earn, one person manages the house, and money moves through UPI, cash, EMIs, gold loans and rent. Salaries arrive, and by month-end the money is gone — **nobody knows where**.

Typical causes:
- **No shared view.** Each earner pays different things; nobody sees the whole picture.
- **Small daily UPI spends** (₹20 tea, ₹200 snacks) silently add up to thousands.
- **Irregular big costs** — college fees, functions, gifts, medical, repairs.
- **Irregular income** (freelance/business) makes planning feel impossible.
- **Debts in many shapes** — home loan, gold loans with auction deadlines, phone EMIs, money borrowed from friends.

## 2. Vision

> Every family member logs money in under 5 seconds, and the family can answer **"Where did our money go?"** and **"What should we do next?"** at a glance.

## 3. Users (roles, not real people)

| Persona | Needs | Device |
|---|---|---|
| **Household manager** (e.g. mother) — salaried, pays groceries/bills/loans | Quick entry, bill reminders, see who spent what | Android phone, simple UI, Tamil later |
| **Irregular earner** (e.g. father) — freelance/business | Log variable income, see monthly average | Android phone |
| **Admin / planner** (e.g. son) — salaried, tech-savvy | Full picture, reports, loan planning, future investing | Desktop web + phone |
| **Student** (e.g. daughter) — pocket money only | Log personal spends fast, see own monthly total | Android phone |

## 4. Core concepts

| Concept | Meaning |
|---|---|
| **Household** | The family. All data belongs to one household. |
| **Member** | A person in the household. Can have a login or be "managed" (someone else logs for them). |
| **Wallet** | Where money sits: *Mom – Cash*, *Mom – Bank (UPI)*, *Son – Bank*. |
| **Transaction** | `income`, `expense`, or `transfer` (between wallets/members — e.g. salary handed over, pocket money). |
| **Category** | Grocery, Bills, Petrol, EMI, Education, Personal, Functions & Gifts, Health… |
| **Bill** | A recurring payment with a due date (EB every 2 months, WiFi monthly, EMI). |
| **Debt** | Home loan, gold loan (with pledged item + auction date), EMI, personal/friend loan. |
| **Asset** | Property, gold (grams/sovereigns), savings, investments. |
| **Goal** | Something to save or pay off for — "Bring back the chain", "Emergency fund". |

## 5. Features & scope

### MVP (Phase 1) — "Know where money goes"
- Sign in (Google or email/password); create household; invite members with a code.
- Wallets per member (cash, bank/UPI).
- **Quick Add** — amount keypad → category chip → save. Defaults: today, my wallet, UPI.
- Income, expense, **transfer** (pocket money, salary handover).
- Transactions list with filters (month, member, category, wallet) + edit/delete.
- **Overview** (web) / **Home** (mobile): money in / out / left, where it went, by member, last 6 months, recent entries.
- Reports: **Spending by category** and **Cash flow** (chart + table + CSV).
- Android APK + web.

### Phase 2 — "Never miss a due"
- Recurring bills & EMIs with due dates (monthly / every 2 months / yearly); "Mark paid" creates the transaction.
- **Debts**: outstanding, interest, progress bar, payment history; gold loans show pledged item + **auction date countdown**.
- Push reminders: bills due in 3 days; **daily 9 PM "log today's spends"** nudge.
- **Reports** (chart + table + CSV each): members (who spends on what), income (irregular income average), daily spending, debts.
- **Balance check**: enter the real wallet/bank balance; the gap vs logged entries shows **unlogged money**, which can be booked as "Unlogged spend" in one tap.

### Phase 3 — "Decide with numbers"
- **Assets & net worth** (flats, gold by weight × rate, savings).
- **Budgets** per category with progress.
- **Goals** with target amount/date.
- **Planner (what-if)**:
  - Extra payment on a debt → new payoff date, interest saved.
  - Refinance house loan at new rate → EMI/interest difference.
  - "Safe to invest" = income − fixed costs − debt plan − emergency fund top-up.
  - SIP calculator (monthly amount × years × expected return).

### Phase 4 — "Grow"
- Investment tracking (SIP, mutual funds, stocks) — manual entries, current value.
- Tamil language.
- Offline entry queue on mobile.
- CSV export; CSV import from bank statements.
- Open-source readiness (demo household, setup guide).

### Out of scope (for now)
- Reading SMS / auto-importing UPI transactions (privacy + Play Store policy).
- Bank account linking / Account Aggregator.
- Live trading, broker integrations, stock tips or investment advice.
- iOS build, Play Store listing.
- Multiple households per user, multi-currency.
- Receipt photos / OCR.

## 6. Key user stories

1. *As a student,* I tap +, type 150, tap "Snacks", done — under 5 seconds.
2. *As the household manager,* I see on the 25th that groceries are at ₹10,400 of ₹12,000.
3. *As the planner,* I see that last month ₹5,500 went to "Personal – Shopping" across the family.
4. *As the household manager,* I get a reminder 3 days before the EB bill and gold loan interest date.
5. *As the planner,* I see the gold loan bar at 60% and the planner says "closed by Aug 2027 if we add ₹12k/month".
6. *As the irregular earner,* I log ₹6,500 from a design job, and see my 6-month average.
7. *As anyone,* I record that Dad gave me ₹200 pocket money — it isn't counted as family spending twice.

## 7. Success measures

- ≥ 90% of days have at least one entry per active member (first 2 months).
- "Unknown" money (income − logged spending − change in balances) < 10% of income by month 3.
- Gold loans closed before their auction dates.
- Every member can add an entry without help after one demo.

## 8. Principles

1. **Speed beats detail.** Amount + category is enough; everything else is optional.
2. **Family-first, not accountant-first.** Plain words: "Money in", "Money out", "Left".
3. **Show, don't scold.** Neutral tone; no shaming of spending.
4. **Private by default.** Data visible only to household members. No ads, no tracking, no selling data.
5. **Free to run.** Must stay within free tiers.

## 9. Open questions

- Should personal spending be visible to everyone in the household? *(Default: yes; maybe "private note" later.)*
- Can a member without a phone be logged by others? *(Yes — "managed member".)*
