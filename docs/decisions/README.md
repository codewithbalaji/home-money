# Architecture Decision Records

Short records of important decisions. New file per decision: `NNNN-short-title.md` with **Context · Decision · Consequences**. Never rewrite an accepted ADR — supersede it with a new one.

| # | Decision | Status |
|---|---|---|
| [0001](0001-monorepo-three-workspaces.md) | Monorepo with `web`, `app`, `backend` workspaces | Accepted |
| [0002](0002-supabase-direct-with-rls.md) | Clients call Supabase directly; RLS is the security boundary | Accepted |
| [0003](0003-money-as-integer-paise.md) | Store money as integer minor units | Accepted |
| [0004](0004-cloudflare-opennext-hosting.md) | Host web on Cloudflare Workers via OpenNext | Accepted |
| [0005](0005-sideloaded-apk.md) | Distribute Android app as a sideloaded APK built locally | Accepted |
| [0006](0006-private-family-data.md) | Real family data stays in gitignored `docs/private/` | Accepted |
| [0007](0007-configurable-locale.md) | Country, currency, timezone and formats are settings, India defaults | Accepted |
