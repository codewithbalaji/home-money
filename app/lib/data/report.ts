import type { CategoryTotal } from "@home-money/backend/api";
import type { CategoryColorToken } from "@home-money/backend/design";
import { groupColor } from "./mappers";
import { type Change, compare } from "./period";

export interface ReportRow {
  categoryId: string;
  name: string;
  icon: string;
  color: CategoryColorToken;
  amountMinor: bigint;
  /** Share of the total, whole percent (rows may not sum to exactly 100). */
  percent: number;
  /** Bar length 0..1, relative to the largest row (so the top row is always full). */
  barRatio: number;
  /** Change vs the same category last period; null when it had no spend then. */
  change: Change | null;
}

export interface Report {
  totalMinor: bigint;
  previousTotalMinor: bigint;
  /** Change of the total vs the previous period; null when there is no previous total. */
  change: Change | null;
  rows: ReportRow[];
}

/** Category bars for one kind, largest first, with % of total and change vs the previous period. */
export function buildReport(
  current: CategoryTotal[],
  previous: CategoryTotal[],
  kind: "expense" | "income",
): Report {
  const cur = current.filter((c) => c.kind === kind && c.amountMinor > 0n);
  const prev = previous.filter((c) => c.kind === kind);
  const prevById = new Map(prev.map((c) => [c.categoryId, c.amountMinor]));
  const total = cur.reduce((s, c) => s + c.amountMinor, 0n);
  const previousTotal = prev.reduce((s, c) => s + c.amountMinor, 0n);
  const sorted = [...cur].sort((a, b) =>
    a.amountMinor === b.amountMinor
      ? a.name.localeCompare(b.name)
      : a.amountMinor > b.amountMinor
        ? -1
        : 1,
  );
  const max = sorted[0]?.amountMinor ?? 0n;
  return {
    totalMinor: total,
    previousTotalMinor: previousTotal,
    change: previousTotal > 0n ? compare(total, previousTotal) : null,
    rows: sorted.map((c) => {
      const before = prevById.get(c.categoryId);
      return {
        categoryId: c.categoryId,
        name: c.name,
        icon: c.icon,
        color: groupColor(c.groupKey),
        amountMinor: c.amountMinor,
        percent: total > 0n ? Math.round(Number((c.amountMinor * 1000n) / total) / 10) : 0,
        barRatio: max > 0n ? Number((c.amountMinor * 10000n) / max) / 10000 : 0,
        change: before && before > 0n ? compare(c.amountMinor, before) : null,
      };
    }),
  };
}
