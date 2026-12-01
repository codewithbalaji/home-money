import type { IsoDate } from "@home-money/backend/dates";

/** "Aug 2027" in the household locale (UTC so the date never shifts). */
export function monthYear(iso: IsoDate, locale: string): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  try {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(y, m - 1, d)));
  } catch {
    return iso.slice(0, 7);
  }
}

/** Short day + month, e.g. "1 Feb" (for toasts). */
export function dayMonth(iso: IsoDate, locale: string): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(y, m - 1, d)));
  } catch {
    return iso;
  }
}
