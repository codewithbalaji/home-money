import { daysUntil, type IsoDate, parseIsoDate, toIsoDate } from "@home-money/backend/dates";

export interface BillGroups<T> {
  overdue: T[];
  thisWeek: T[];
  later: T[];
}

/** Overdue (before today) / this week (today..+7 days) / later, each sorted by due date. */
export function groupBills<T extends { nextDueOn: IsoDate }>(
  bills: readonly T[],
  today: IsoDate,
): BillGroups<T> {
  const sorted = [...bills].sort((a, b) => a.nextDueOn.localeCompare(b.nextDueOn));
  const groups: BillGroups<T> = { overdue: [], thisWeek: [], later: [] };
  for (const b of sorted) {
    const d = daysUntil(b.nextDueOn, today);
    (d < 0 ? groups.overdue : d <= 7 ? groups.thisWeek : groups.later).push(b);
  }
  return groups;
}

/** First occurrence of `dueDay` on or after `today` (day clamped to the month's last day). */
export function defaultNextDue(today: IsoDate, dueDay: number): IsoDate {
  const { y, m, d } = parseIsoDate(today);
  const pick = (yy: number, mm: number) => {
    const first = new Date(Date.UTC(yy, mm - 1, 1));
    const last = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    return toIsoDate(first.getUTCFullYear(), first.getUTCMonth() + 1, Math.min(dueDay, last));
  };
  const thisMonth = pick(y, m);
  return thisMonth >= toIsoDate(y, m, d) ? thisMonth : pick(y, m + 1);
}
