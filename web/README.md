# web — Home Money website

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · shadcn/ui · Recharts · deployed to Cloudflare Workers via OpenNext.

- Pages plan: [../docs/WEB.md](../docs/WEB.md)
- Design: [DESIGN.md](DESIGN.md) (this app) + [../docs/DESIGN.md](../docs/DESIGN.md) (shared system)
- Deploy: [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md#web-cloudflare-workers-via-opennext)

```bash
pnpm --filter web dev        # http://localhost:3000
pnpm --filter web test       # Vitest
pnpm --filter web test:e2e   # Playwright
pnpm --filter web typecheck  # tsc --noEmit
pnpm --filter web preview    # build + local Workers runtime (workerd)
pnpm --filter web deploy     # Cloudflare
```

## Notes

- Theme CSS variables live in `app/globals.css` and mirror `@home-money/backend/design` tokens; `lib/theme.test.ts` fails on drift. shadcn variables (`--primary`, `--card`, `--ring`, …) alias the token variables.
- Copy comes from `@home-money/backend/i18n/en.json` via next-intl (`i18n/request.ts`); no hard-coded strings in components.
- Playwright needs Chromium system libs on Linux: `pnpm --filter web exec playwright install --with-deps chromium` (needs sudo).
- Copy `.env.example` to `.env.local` for Supabase settings.
