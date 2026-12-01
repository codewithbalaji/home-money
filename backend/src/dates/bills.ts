/** Bill scheduling helpers (docs/DATA_MODEL.md `bills`). Pure, plain `YYYY-MM-DD` dates. */
import { type IsoDate, parseIsoDate, toIsoDate } from "./dates";

export type BillFrequency = "monthly" | "bimonthly" | "quarterly" | "yearly" | "once";

const STEP_MONTHS: Record<Exclude<BillFrequency, "once">, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  yearly: 12,
};

/**
 * The next due date after `currentDue`. The day-of-month is `dueDay`, clamped to the month's last
 * day (31 -> Feb 28/29), so a bill due on the 31st recovers after a short month.
 * `once` bills do not recur: returns `null`.
 */
export function nextDueOn(
  currentDue: IsoDate,
  frequency: BillFrequency,
  dueDay: number,
): IsoDate | null {
  if (frequency === "once") return null;
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    throw new Error(`Invalid due day: ${dueDay}`);
  }
  const { y, m } = parseIsoDate(currentDue);
  const first = new Date(Date.UTC(y, m - 1 + STEP_MONTHS[frequency], 1));
  const ty = first.getUTCFullYear();
  const tm = first.getUTCMonth() + 1;
  const last = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
  return toIsoDate(ty, tm, Math.min(dueDay, last));
}

/** Whole days from `today` to `date` (negative when overdue). */
export function daysUntil(date: IsoDate, today: IsoDate): number {
  const a = parseIsoDate(date);
  const b = parseIsoDate(today);
  return Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d)) / 86_400_000);
}
