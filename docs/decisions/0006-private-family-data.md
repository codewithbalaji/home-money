# 0006 — Real family data stays private

**Status:** Accepted · 2026-12-01

## Context
The project may be open-sourced. Planning docs reference real salaries, loans and property.

## Decision
Real data lives only in `docs/private/` (gitignored) and in the production database. Public docs, seeds, tests and screenshots use the fictional "Example Family".

## Consequences
- Agents and contributors must not copy private numbers into committed files.
- Before open-sourcing, run a history scan (e.g. gitleaks + manual grep for known amounts).
