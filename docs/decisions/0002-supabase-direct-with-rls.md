# 0002 — Supabase direct access, RLS as security boundary

**Status:** Accepted · 2026-12-01 · **Amended** 2026-12-01 (where code runs, performance)

## Context
Free hosting, small team, two clients. A custom API server adds cost and code.

Question raised before Phase 1: should clients call Supabase directly, or should we build our own API endpoints and call Supabase only server-side?

## Decision
Web and app use `supabase-js` with the user's JWT. Row Level Security on every table limits access to the user's household. Aggregations are SQL functions/views (`security invoker`) so both clients get identical numbers.

Where code runs:
- **Web:** reads in Server Components (`@supabase/ssr`), writes via Server Actions or optimistic client mutations. Server-side rendering without a separate API layer.
- **App:** `supabase-js` directly — one network hop.
- **Secrets, third-party APIs, push:** Supabase Edge Functions.
- **No** Next.js API routes acting as a data proxy.

## Alternatives considered
**Own API (Next.js route handlers / Worker) in front of Supabase.** Rejected:
- Extra hop for every app request (phone → Cloudflare → Supabase) = slower.
- Every app call would count against the Workers free quota (100k req/day).
- Duplicate types, validation and error handling for no security gain — security is enforced in Postgres by RLS either way; hiding queries behind an API is not a security boundary.

Revisit if: third parties need to call us, business logic can't live in SQL, or we must decouple from Supabase.

## Consequences
- RLS mistakes = data leaks → pgTAP tests for every table/policy are mandatory.
- RLS mistakes can also = slow queries → policies follow ARCHITECTURE.md §7.2 (`(select auth.uid())`, `stable security definer` helper, indexed policy columns), and every RPC/list query has a perf test (TESTING.md § Performance).
- Complex server logic goes to Postgres functions or Edge Functions, not Next.js API routes.
- `service_role` key never ships to clients.
