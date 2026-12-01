# 0007 — Configurable country, currency, timezone and formats

**Status:** Accepted · 2026-12-01

## Context
The first users are an Indian family (INR, Asia/Kolkata, DD/MM/YYYY, lakh/crore, April FY). The project may be open-sourced, and even within one family people prefer different date/number styles.

## Decision
- **Household settings** (admin): country, currency, timezone, default locale, FY start month, week start, cycle start day, gold unit/rate, spend visibility.
- **Member preferences**: language, date format, time format, number system, theme, Quick Add defaults, privacy, notifications.
- Choosing a country fills defaults from `backend/src/locale/presets.ts`; every value can be overridden.
- Resolution order: member preference → household setting → country preset.
- One currency per household; it is locked once transactions exist (no conversion).

## Consequences
- No hard-coded `₹`, `en-IN`, or `Asia/Kolkata` anywhere outside presets.
- Money columns renamed `*_minor` (see 0003).
- Formatter tests must cover multiple locales/timezones.
