import { addDays, cycleRange, type DateRange, parseIsoDate } from "@home-money/backend/dates";

/** This month's cycle (honours the household `cycle_start_day`). */
export function currentCycle(today: string, cycleStartDay: number): DateRange {
  return cycleRange(today, cycleStartDay);
}

/** `offset` cycles away from `range` (-1 = previous). */
export function shiftCycle(range: DateRange, offset: number, cycleStartDay: number): DateRange {
  let r = range;
  for (let i = 0; i < Math.abs(offset); i++) {
    r = cycleRange(offset < 0 ? addDays(r.start, -1) : addDays(r.end, 1), cycleStartDay);
  }
  return r;
}

/** A cycle is named after the month it ends in (Nov 25 - Dec 24 is "Dec"). */
export function cycleMonth(range: DateRange): { month: number; year: number } {
  const { m, y } = parseIsoDate(range.end);
  return { month: m, year: y };
}

export type Direction = "up" | "down" | "same";

export interface Change {
  direction: Direction;
  /** Absolute difference in minor units. */
  diffMinor: bigint;
  /** Whole percent vs `previous`; null when there is nothing to compare against. */
  percent: number | null;
}

/** Change from `previous` to `current`. */
export function compare(current: bigint, previous: bigint): Change {
  const diff = current - previous;
  const abs = diff < 0n ? -diff : diff;
  const base = previous < 0n ? -previous : previous;
  return {
    direction: diff > 0n ? "up" : diff < 0n ? "down" : "same",
    diffMinor: abs,
    percent: base === 0n ? null : Math.round(Number((abs * 1000n) / base) / 10),
  };
}
