import type { BudgetVsActual, DebtProgress, UpcomingItem } from "@home-money/backend/api";

/** Budget rows at or above this share of the limit show on the Overview. */
export const BUDGET_WARN_PCT = 80;

/** Categories near or over their limit, worst first, at most `max`. */
export function nearLimit(rows: BudgetVsActual[], max = 5): BudgetVsActual[] {
  return rows
    .filter((r) => r.pctUsed >= BUDGET_WARN_PCT)
    .sort((a, b) => b.pctUsed - a.pctUsed)
    .slice(0, max);
}

/** Open debts only (closed ones are history), as the Loans block lists them. */
export function openLoans(rows: DebtProgress[]): DebtProgress[] {
  return rows.filter((r) => r.status !== "closed");
}

/** Which link a due item uses: bills mark paid on /bills, debt dates on /loans. */
export function dueHref(item: Pick<UpcomingItem, "kind" | "debtId">): string {
  return item.kind === "bill" ? "/bills" : item.debtId ? `/loans/${item.debtId}` : "/loans";
}

/** The most recent check, preferring one that still has an unresolved gap. */
export function latestGap<T extends { gapMinor: bigint; resolution: string }>(
  checks: T[],
): T | null {
  return checks.find((c) => c.gapMinor !== 0n && c.resolution === "none") ?? checks[0] ?? null;
}
