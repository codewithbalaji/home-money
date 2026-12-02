import { addMonths, type IsoDate, parseIsoDate, toIsoDate } from "@home-money/backend/dates";

/** "Dec 2026" for any date inside the month. Calendar facts only: no timezone involved. */
export function monthLabel(iso: IsoDate): string {
  return new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/** First day of the month containing `iso`, shifted by `months`. */
export function monthStart(iso: IsoDate, months = 0): IsoDate {
  const { y, m } = parseIsoDate(iso);
  return addMonths(toIsoDate(y, m, 1), months);
}

export interface Delta {
  direction: "up" | "down" | "flat";
  /** Whole-number percent magnitude (no sign). */
  percent: number;
}

/** Change from `prev` to `cur`. Null when there is no previous value to compare with. */
export function pctChange(cur: number | bigint, prev: number | bigint): Delta | null {
  const c = Number(cur);
  const p = Number(prev);
  if (p === 0) return c === 0 ? { direction: "flat", percent: 0 } : null;
  const pct = Math.round(((c - p) / Math.abs(p)) * 100);
  return { direction: pct > 0 ? "up" : pct < 0 ? "down" : "flat", percent: Math.abs(pct) };
}

/** Build `/path?period=..&member=..` keeping only set values. */
export function withQuery(path: string, params: Record<string, string | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `${path}?${qs}` : path;
}
