import { type DateRange, parseIsoDate, toIsoDate } from "@home-money/backend/dates";

export type BudgetState = "ok" | "warning" | "danger";

/** Warning from 80% used, danger once over the limit (always shown with text too). */
export function budgetState(pctUsed: number): BudgetState {
  if (pctUsed > 100) return "danger";
  if (pctUsed >= 80) return "warning";
  return "ok";
}

/** Bar fill 0-100 regardless of overspend. */
export const barPct = (pctUsed: number) => Math.max(0, Math.min(100, pctUsed));

/** Budget month (`YYYY-MM-01`) of a cycle: the month its start date falls in. */
export function budgetMonth(cycle: DateRange): string {
  const { y, m } = parseIsoDate(cycle.start);
  return toIsoDate(y, m, 1);
}
