# 0001 — Monorepo with three workspaces

**Status:** Accepted · 2026-12-01

## Context
Web and mobile share types, validation, money/loan math and UI strings. One developer maintains everything.

## Decision
One repo, pnpm workspaces + Turborepo, three packages: `web` (Next.js), `app` (Expo), `@home-money/backend` (Supabase project + shared TS in `backend/src`). No separate `packages/shared` folder — shared code lives in `backend/src` to keep the top level to three app folders plus `docs/`.

## Consequences
- Single PR can change schema + types + both clients.
- `web` and `app` must never import from each other.
- Shared package must stay framework-free (no React) so edge functions can use it too.
