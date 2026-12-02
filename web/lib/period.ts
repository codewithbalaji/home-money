import { addDays, cycleRange, type DateRange, type IsoDate } from "@home-money/backend/dates";

export interface Period {
  range: DateRange;
  /** Start date of the previous cycle (URL value for the "previous" button). */
  prev: IsoDate;
  /** Start date of the next cycle, or null when this is the current cycle (cannot go to the future). */
  next: IsoDate | null;
  isCurrent: boolean;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** True for a well-formed calendar date string. */
export function isIsoDate(value: string | null | undefined): value is IsoDate {
  if (!value || !ISO.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * Resolve the `?period=` URL value (any date inside the wanted cycle, normally its start) into a
 * cycle range. Missing or invalid values mean the current cycle. `cycleStartDay` 1 = calendar month.
 */
export function resolvePeriod(opts: {
  param?: string | null;
  today: IsoDate;
  cycleStartDay: number;
}): Period {
  const { param, today, cycleStartDay } = opts;
  const current = cycleRange(today, cycleStartDay);
  const anchor = isIsoDate(param) ? param : today;
  let range = cycleRange(anchor, cycleStartDay);
  // No future cycles: clamp to the current one.
  if (range.start > current.start) range = current;
  const isCurrent = range.start === current.start;
  return {
    range,
    prev: cycleRange(addDays(range.start, -1), cycleStartDay).start,
    next: isCurrent ? null : cycleRange(addDays(range.end, 1), cycleStartDay).start,
    isCurrent,
  };
}

/** The value to store in the URL for a cycle start: null for the current cycle (clean URLs). */
export function periodParam(start: IsoDate, today: IsoDate, cycleStartDay: number): string | null {
  return start === cycleRange(today, cycleStartDay).start ? null : start;
}

/** Heading text for a cycle: "Dec 2026" for calendar months, otherwise "25 Nov – 24 Dec 2026". */
export function periodLabel(
  range: DateRange,
  cycleStartDay: number,
  formatDay: (iso: IsoDate) => string,
): string {
  if (cycleStartDay === 1) {
    return new Intl.DateTimeFormat("en", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${range.start}T00:00:00Z`));
  }
  return `${formatDay(range.start)} \u2013 ${formatDay(range.end)}`;
}
