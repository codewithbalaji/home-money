import { cycleRange, type DateRange } from "@home-money/backend/dates";

/** This month's cycle, tolerating a missing/invalid start day (falls back to the 1st). */
export function currentCycleFor(today: string, cycleStartDay: number | undefined): DateRange {
  const day = cycleStartDay && cycleStartDay >= 1 && cycleStartDay <= 28 ? cycleStartDay : 1;
  return cycleRange(today, day);
}
