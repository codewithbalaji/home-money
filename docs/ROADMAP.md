# Roadmap — Home Money

Small, shippable phases. Each phase ends with something the family actually uses.

## Phase 0 — Foundation (≈ 1 week)
- [x] Docs: product, design, architecture, data model, web/mobile plans, testing, deployment
- [x] Root: pnpm workspace, Turborepo, Biome, tsconfig base, Lefthook, `.env.example`s
- [x] `backend/`: `supabase init`, package `@home-money/backend` skeleton, money helpers + tests
- [ ] `web/`: Next.js 16 + Tailwind 4 + shadcn/ui + OpenNext Cloudflare, hello page deployed to `workers.dev` — *scaffolded + OpenNext build OK; deploy pending (cloud deferred)*
- [ ] `app/`: Expo SDK 58 + Expo Router + NativeWind, hello screen, first local APK build — *scaffolded, runs in Expo Go; APK pending (no JDK/SDK yet)*
- [x] CI: lint, typecheck, Vitest, pgTAP, Playwright skeleton
- [ ] Supabase cloud project created + linked

## Phase 1 — MVP: "Know where money goes" (≈ 2–3 weeks)
- [ ] Migrations: households, members, invites, wallets, categories, transactions + RLS + pgTAP
- [ ] Auth (Google + email/password), onboarding, invite codes, managed members
- [ ] Quick Add (web dialog + mobile keypad screen), transfers
- [ ] Transactions list + filters + edit + soft delete/undo
- [ ] Web shell: sidebar, page header filters (URL state)
- [ ] Overview: in/out/left, where it went, by member, last 6 months, recent
- [ ] Transactions table; Categories + Cash flow reports
- [ ] Mobile Home + Report (category bars)
- [ ] Settings: household (country, currency, timezone, FY, cycle day), my preferences (language, date/time/number format, theme, hide amounts), wallets, categories, members — see SETTINGS.md
- [ ] APK v1.0 to family; web live
- **Exit:** all 4 members log daily for 2 weeks.

## Phase 2 — "Never miss a due" (≈ 2 weeks)
- [ ] Bills (monthly/bimonthly/yearly), mark paid
- [ ] Debts + payments + splits; gold loan auction countdown
- [ ] Notification preferences + quiet hours; app lock (biometric/PIN)
- [ ] Push: daily nudge, bill due, auction warnings, monthly summary
- [ ] Reports: members, income, daily, debts, unlogged (chart + table + CSV)
- [ ] Balance check → unlogged money
- [ ] Overview: due soon, loans, unlogged; mobile Report Trend tab
- **Exit:** first full month report shows < 15% unexplained money.

## Phase 3 — "Decide with numbers" (≈ 2 weeks)
- [ ] Assets + gold rate + net worth
- [ ] Budgets (budget vs actual report), goals
- [ ] Net worth page + Year summary report; Overview budgets block
- [ ] Planner: debt payoff, refinance, SIP, safe-to-invest
- **Exit:** a family plan is written down: gold loans → friend → emergency fund → SIP.

## Phase 4 — "Grow & share"
- [ ] Investments (SIP/MF/stocks) manual tracking
- [ ] Tamil translation
- [ ] Offline mutation queue on mobile
- [ ] CSV export/import
- [ ] Open-source prep: demo household, screenshots, CONTRIBUTING, LICENSE, scrub history check

## Later / ideas
- Android home-screen widget (quick add)
- Shared "family cash box" wallet
- Recurring templates (pocket money auto-entries)
- Year-in-review
