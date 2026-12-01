# Roadmap — Home Money

> **Status 2026-12-01:** all phases are built and tested locally (branch `phase-1`). Open items are production rollout steps that need your accounts: Supabase cloud, Cloudflare deploy, signed APK + push (EAS/FCM). See `docs/DEPLOYMENT.md`.

Small, shippable phases. Each phase ends with something the family actually uses.

## Phase 0 — Foundation (≈ 1 week)
- [x] Docs: product, design, architecture, data model, web/mobile plans, testing, deployment
- [x] Root: pnpm workspace, Turborepo, Biome, tsconfig base, Lefthook, `.env.example`s
- [x] `backend/`: `supabase init`, package `@home-money/backend` skeleton, money helpers + tests
- [ ] `web/`: Next.js 16 + Tailwind 4 + shadcn/ui + OpenNext Cloudflare, hello page deployed to `workers.dev` — *built; OpenNext build OK; deploy needs Cloudflare account (see DEPLOYMENT.md)*
- [ ] `app/`: Expo SDK 58 + Expo Router + NativeWind, hello screen, first local APK build — *built; APK build after toolchain setup*
- [x] CI: lint, typecheck, Vitest, pgTAP, Playwright skeleton
- [ ] Supabase cloud project created + linked

## Phase 1 — MVP: "Know where money goes" (≈ 2–3 weeks)
- [x] Migrations: households, members, invites, wallets, categories, transactions + RLS + pgTAP
- [x] Auth (Google + email/password), onboarding, invite codes, managed members
- [x] Quick Add (web dialog + mobile keypad screen), transfers
- [x] Transactions list + filters + edit + soft delete/undo
- [x] Web shell: sidebar, page header filters (URL state)
- [x] Overview: in/out/left, where it went, by member, last 6 months, recent
- [x] Transactions table; Categories + Cash flow reports
- [x] Mobile Home + Report (category bars)
- [x] Settings: household (country, currency, timezone, FY, cycle day), my preferences (language, date/time/number format, theme, hide amounts), wallets, categories, members — see SETTINGS.md
- [ ] APK v1.0 to family; web live
- **Exit:** all 4 members log daily for 2 weeks.

## Phase 2 — "Never miss a due" (≈ 2 weeks)
- [x] Bills (monthly/bimonthly/yearly), mark paid
- [x] Debts + payments + splits; gold loan auction countdown
- [x] Notification preferences + quiet hours; app lock (biometric/PIN)
- [x] Push: daily nudge, bill due, auction warnings, monthly summary
- [x] Reports: members, income, daily, debts, unlogged (chart + table + CSV)
- [x] Balance check → unlogged money
- [x] Overview: due soon, loans, unlogged; mobile Report Trend tab
- **Exit:** first full month report shows < 15% unexplained money.

## Phase 3 — "Decide with numbers" (≈ 2 weeks)
- [x] Assets + gold rate + net worth
- [x] Budgets (budget vs actual report), goals
- [x] Net worth page + Year summary report; Overview budgets block
- [x] Planner: debt payoff, refinance, SIP, safe-to-invest
- **Exit:** a family plan is written down: gold loans → friend → emergency fund → SIP.

## Phase 4 — "Grow & share"
- [x] Investments (SIP/MF/stocks) manual tracking — as assets of kind `investment` with value history; contributions logged under the Savings/Investment category
- [x] Tamil translation
- [x] Offline mutation queue on mobile
- [x] CSV export/import
- [x] Open-source prep: demo household, screenshots, CONTRIBUTING, LICENSE, scrub history check

## Later / ideas
- Android home-screen widget (quick add)
- Shared "family cash box" wallet
- Recurring templates (pocket money auto-entries)
- Year-in-review
