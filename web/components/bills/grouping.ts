import type { BillRecord } from "@home-money/backend/api";
import { daysUntil, type IsoDate } from "@home-money/backend/dates";

export type BillView = BillRecord & { days: number };

export interface BillGroups {
  overdue: BillView[];
  week: BillView[];
  later: BillView[];
  inactive: BillView[];
}

/** Days ahead that count as "this week" (today included). */
export const WEEK_DAYS = 7;

/** Overdue / due within the week / later (all soonest first); deactivated bills go last. */
export function groupBills(bills: BillRecord[], today: IsoDate): BillGroups {
  const g: BillGroups = { overdue: [], week: [], later: [], inactive: [] };
  const views = bills
    .map((b): BillView => ({ ...b, days: daysUntil(b.nextDueOn, today) }))
    .sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
  for (const b of views) {
    if (!b.isActive) g.inactive.push(b);
    else if (b.days < 0) g.overdue.push(b);
    else if (b.days <= WEEK_DAYS) g.week.push(b);
    else g.later.push(b);
  }
  return g;
}
