# web — Home Money website

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · shadcn/ui · Recharts · deployed to Cloudflare Workers via OpenNext.

- Pages plan: [../docs/WEB.md](../docs/WEB.md)
- Design: [DESIGN.md](DESIGN.md) (this app) + [../docs/DESIGN.md](../docs/DESIGN.md) (shared system)
- Deploy: [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md#web-cloudflare-workers-via-opennext)

> Not scaffolded yet — see ROADMAP Phase 0.

```bash
pnpm --filter web dev        # http://localhost:3000
pnpm --filter web test       # Vitest
pnpm --filter web test:e2e   # Playwright
pnpm --filter web preview    # local Workers runtime
pnpm --filter web deploy     # Cloudflare
```
