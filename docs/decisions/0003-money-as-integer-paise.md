# 0003 — Money as integer minor units

**Status:** Accepted · 2026-12-01

## Context
Floating-point math causes rounding errors (0.1 + 0.2). INR has 2 decimal places (paise).

## Decision
All amounts stored as `bigint` minor units of the household currency (paise for INR) in columns named `*_minor`, always positive; direction comes from transaction `kind`. Conversion/formatting only via `@home-money/backend/money` helpers. Interest rates stored as basis points (`interest_rate_bps`).

## Consequences
- JS side uses `number` (safe up to ₹90 trillion) — fine for a household.
- UI must convert at input/output edges only.
