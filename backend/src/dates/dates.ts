/**
 * Date helpers. Spec: AGENTS.md "Dates", docs/SETTINGS.md §5.
 *
 * Calendar dates are plain `YYYY-MM-DD` strings (matching Postgres `date` / `occurred_on`), so they
 * never shift with the device timezone. Only `todayIn` / `dateInZone` consult a timezone, using the
 * built-in `Intl` (no date library needed). All arithmetic is done in UTC on those plain dates.
 */
import type { DateFormat, TimeFormat } from "../locale/presets";

export type IsoDate = string; // "YYYY-MM-DD"

export interface DateRange {
  /** First day, inclusive. */
  start: IsoDate;
  /** Last day, inclusive. */
  end: IsoDate;
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Short month names per UI language (same as `mobileMonths` in the i18n files); English by default. */
const MONTHS_BY_LANGUAGE: Record<string, readonly string[]> = {
  ta: ["ஜன", "பிப்", "மார்", "ஏப்", "மே", "ஜூன்", "ஜூலை", "ஆக", "செப்", "அக்", "நவ", "டிச"],
};

const pad = (n: number, w = 2): string => String(n).padStart(w, "0");

export function parseIsoDate(date: IsoDate): { y: number; m: number; d: number } {
  const match = ISO_RE.exec(date);
  if (!match) throw new Error(`Invalid date: ${date}`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const back = new Date(Date.UTC(y, m - 1, d));
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) {
    throw new Error(`Invalid date: ${date}`);
  }
  return { y, m, d };
}

export function toIsoDate(y: number, m: number, d: number): IsoDate {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${pad(dt.getUTCFullYear(), 4)}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const { y, m, d } = parseIsoDate(date);
  return toIsoDate(y, m, d + days);
}

export function addMonths(date: IsoDate, months: number): IsoDate {
  const { y, m, d } = parseIsoDate(date);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return toIsoDate(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(d, last));
}

/** The calendar date at instant `at` in IANA zone `timeZone`. */
export function dateInZone(timeZone: string, at: Date): IsoDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value as string;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** "Today" in the household timezone. `now` is injectable for tests. */
export function todayIn(timeZone: string, now: Date = new Date()): IsoDate {
  return dateInZone(timeZone, now);
}

/** Wall-clock `HH:mm` at instant `at` in IANA zone `timeZone`. */
export function timeInZone(timeZone: string, at: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value as string;
  return `${get("hour")}:${get("minute")}`;
}

function resolveDate(date: IsoDate | Date, timeZone?: string): IsoDate {
  if (typeof date === "string") return date;
  if (!timeZone) throw new Error("timeZone is required when passing a Date instance");
  return dateInZone(timeZone, date);
}

/**
 * The month cycle containing `date`. With `cycleStartDay` = 25 and date 2026-12-10 the cycle is
 * 2026-11-25 .. 2026-12-24. Day 1 gives the calendar month. Valid days are 1-28.
 */
export function cycleRange(
  date: IsoDate | Date,
  cycleStartDay: number,
  timeZone?: string,
): DateRange {
  if (!Number.isInteger(cycleStartDay) || cycleStartDay < 1 || cycleStartDay > 28) {
    throw new Error(`cycle_start_day must be 1-28, got ${cycleStartDay}`);
  }
  const { y, m, d } = parseIsoDate(resolveDate(date, timeZone));
  const startMonthOffset = d >= cycleStartDay ? 0 : -1;
  const start = toIsoDate(y, m + startMonthOffset, cycleStartDay);
  const end = addDays(toIsoDate(y, m + startMonthOffset + 1, cycleStartDay), -1);
  return { start, end };
}

/** Financial year containing `date`; `fyStartMonth` 1-12 (April -> 2026-04-01..2027-03-31). */
export function fyRange(date: IsoDate | Date, fyStartMonth: number, timeZone?: string): DateRange {
  if (!Number.isInteger(fyStartMonth) || fyStartMonth < 1 || fyStartMonth > 12) {
    throw new Error(`fy_start_month must be 1-12, got ${fyStartMonth}`);
  }
  const { y, m } = parseIsoDate(resolveDate(date, timeZone));
  const startYear = m >= fyStartMonth ? y : y - 1;
  const start = toIsoDate(startYear, fyStartMonth, 1);
  const end = addDays(toIsoDate(startYear + 1, fyStartMonth, 1), -1);
  return { start, end };
}

/** "FY 2026-27" for April-start years, "FY 2026" when the year starts in January. */
export function fyLabel(date: IsoDate | Date, fyStartMonth: number, timeZone?: string): string {
  const { start } = fyRange(date, fyStartMonth, timeZone);
  const y = parseIsoDate(start).y;
  return fyStartMonth === 1 ? `FY ${y}` : `FY ${y}-${pad((y + 1) % 100)}`;
}

export interface DatePrefs {
  date_format: DateFormat;
  timezone?: string;
  /** UI locale ("ta-IN"); only changes the month name in "D MMM YYYY". Omitted or unknown: English. */
  locale?: string | null;
}

function monthNames(locale: string | null | undefined): readonly string[] {
  const language = locale?.toLowerCase().split(/[-_]/)[0];
  return (language && MONTHS_BY_LANGUAGE[language]) || MONTHS;
}

/** Format a calendar date per the member's `date_format`. Date instances use `prefs.timezone`. */
export function formatDate(date: IsoDate | Date, prefs: DatePrefs): string {
  const { y, m, d } = parseIsoDate(resolveDate(date, prefs.timezone));
  switch (prefs.date_format) {
    case "DD/MM/YYYY":
      return `${pad(d)}/${pad(m)}/${y}`;
    case "DD-MM-YYYY":
      return `${pad(d)}-${pad(m)}-${y}`;
    case "D MMM YYYY":
      return `${d} ${monthNames(prefs.locale)[m - 1]} ${y}`;
    case "MM/DD/YYYY":
      return `${pad(m)}/${pad(d)}/${y}`;
    case "YYYY-MM-DD":
      return `${y}-${pad(m)}-${pad(d)}`;
  }
}

export interface TimePrefs {
  time_format: TimeFormat;
  timezone?: string;
}

/** Format `HH:mm[:ss]` (a stored `time`) or a Date (shown in `prefs.timezone`): `9:00 PM` / `21:00`. */
export function formatTime(time: string | Date, prefs: TimePrefs): string {
  let hhmm: string;
  if (typeof time === "string") {
    hhmm = time;
  } else {
    if (!prefs.timezone) throw new Error("timezone is required when passing a Date instance");
    hhmm = timeInZone(prefs.timezone, time);
  }
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(hhmm);
  const h = match ? Number(match[1]) : Number.NaN;
  const min = match ? Number(match[2]) : Number.NaN;
  if (!(h >= 0 && h <= 23 && min >= 0 && min <= 59)) throw new Error(`Invalid time: ${hhmm}`);
  if (prefs.time_format === "24h") return `${pad(h)}:${pad(min)}`;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(min)} ${suffix}`;
}
