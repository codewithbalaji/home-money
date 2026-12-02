import { formatDate, type IsoDate } from "@home-money/backend/dates";
import type { ResolvedPrefs } from "@home-money/backend/locale";

const GRACE_DAYS = 7;

/** Household-local calendar date (YYYY-MM-DD) the household is purged: request time + 7 days. */
export function purgeDate(requestedAt: string, timezone: string): IsoDate {
  const at = new Date(new Date(requestedAt).getTime() + GRACE_DAYS * 86_400_000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}` as IsoDate;
}

/** The purge date formatted with the viewer's date preference. */
export function purgeDateLabel(requestedAt: string, prefs: ResolvedPrefs): string {
  return formatDate(purgeDate(requestedAt, prefs.timezone), {
    date_format: prefs.date_format,
    timezone: prefs.timezone,
    locale: prefs.locale,
  });
}
