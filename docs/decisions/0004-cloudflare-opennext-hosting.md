# 0004 — Cloudflare Workers via OpenNext

**Status:** Accepted · 2026-12-01

## Context
Need free, fast hosting for a Next.js App Router app, ideally with edge presence in India.

## Decision
Deploy with `@opennextjs/cloudflare` to Cloudflare Workers (free plan, Node.js compatibility).

## Consequences
- 3 MiB compressed bundle limit on free plan → keep server dependencies lean, load charts client-side.
- Some Next.js features may lag Vercel; check OpenNext compatibility before upgrading Next.js majors.
- 100k requests/day free is far above family usage.
