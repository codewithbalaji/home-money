# 0002 — Supabase direct access, RLS as security boundary

**Status:** Accepted · 2026-12-01

## Context
Free hosting, small team, two clients. A custom API server adds cost and code.

## Decision
Web and app use `supabase-js` with the user's JWT. Row Level Security on every table limits access to the user's household. Aggregations are SQL functions/views (`security invoker`) so both clients get identical numbers.

## Consequences
- RLS mistakes = data leaks → pgTAP tests for every table/policy are mandatory.
- Complex server logic goes to Postgres functions or Edge Functions, not Next.js API routes.
- `service_role` key never ships to clients.
