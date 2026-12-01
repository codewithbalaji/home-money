import type { CashflowMonth, IncomeBySourceRow, NetWorthPoint } from "@home-money/backend/api";
import { parseIsoDate, toIsoDate } from "@home-money/backend/dates";
import { currentCycle, shiftCycle } from "./period";

export const TREND_CYCLES = 6;

/** From / to of the last `n` cycles, ending with the current one. */
export function trendRange(today: string, cycleStartDay: number, n = TREND_CYCLES) {
  const cur = currentCycle(today, cycleStartDay);
  return { from: shiftCycle(cur, -(n - 1), cycleStartDay).start, to: cur.end };
}

/** First day of the month `back` months before `today`, and today: the net-worth window. */
export function monthsRange(today: string, n = TREND_CYCLES) {
  const { y, m } = parseIsoDate(today);
  const index = y * 12 + (m - 1) - (n - 1);
  return { from: toIsoDate(Math.floor(index / 12), (index % 12) + 1, 1), to: today };
}

export interface TrendBar {
  /** Month number (1-12) the cycle is named after (the month it ends in). */
  month: number;
  inMinor: bigint;
  outMinor: bigint;
  netMinor: bigint;
  /** 0..1 heights relative to the largest bar of the whole chart. */
  inRatio: number;
  outRatio: number;
}

/**
 * `cashflowSeries` rows -> bars. The RPC buckets a cycle under the month it STARTS in; the app names
 * a cycle after the month it ENDS in (Nov 25 - Dec 24 = "Dec"), so with a cycle day above 1 the
 * label moves one month on.
 */
export function buildTrend(series: CashflowMonth[], cycleStartDay: number): TrendBar[] {
  let max = 0n;
  for (const s of series) {
    if (s.incomeMinor > max) max = s.incomeMinor;
    if (s.expenseMinor > max) max = s.expenseMinor;
  }
  const ratio = (v: bigint) => (max > 0n ? Number((v * 10000n) / max) / 10000 : 0);
  return series.map((s) => {
    const { m } = parseIsoDate(s.month);
    return {
      month: cycleStartDay > 1 ? (m % 12) + 1 : m,
      inMinor: s.incomeMinor,
      outMinor: s.expenseMinor,
      netMinor: s.incomeMinor - s.expenseMinor,
      inRatio: ratio(s.incomeMinor),
      outRatio: ratio(s.expenseMinor),
    };
  });
}

export interface IncomeSource {
  categoryId: string;
  name: string;
  totalMinor: bigint;
  avgMinor: bigint;
  minMinor: bigint;
  maxMinor: bigint;
}

/** `incomeBySource` rows -> one row per source (largest total first) with 6-month avg / min / max. */
export function buildIncomeSources(rows: IncomeBySourceRow[]): IncomeSource[] {
  const by = new Map<string, IncomeSource>();
  for (const r of rows) {
    const cur = by.get(r.categoryId);
    if (cur) cur.totalMinor += r.amountMinor;
    else
      by.set(r.categoryId, {
        categoryId: r.categoryId,
        name: r.categoryName,
        totalMinor: r.amountMinor,
        avgMinor: r.avgMonthlyMinor,
        minMinor: r.minMonthlyMinor,
        maxMinor: r.maxMonthlyMinor,
      });
  }
  return [...by.values()]
    .filter((s) => s.totalMinor > 0n)
    .sort((a, b) =>
      a.totalMinor === b.totalMinor
        ? a.name.localeCompare(b.name)
        : a.totalMinor > b.totalMinor
          ? -1
          : 1,
    );
}

export interface NetWorthView {
  assetsMinor: bigint;
  debtsMinor: bigint;
  /** Always assets - debts (recomputed, so the three numbers on screen add up). */
  netMinor: bigint;
  byKind: {
    kind: "property" | "gold" | "savings" | "investment" | "vehicle" | "other";
    minor: bigint;
  }[];
  /** Month-end points, oldest first, for the line. */
  points: { month: number; netMinor: bigint }[];
  /** Net change from the first to the last point; null with fewer than two points. */
  changeMinor: bigint | null;
}

const KINDS = ["property", "gold", "savings", "investment", "vehicle", "other"] as const;

/** Net worth = assets by kind - debts, plus the series for the line. Zero kinds are dropped. */
export function buildNetWorth(series: NetWorthPoint[]): NetWorthView | null {
  const last = series[series.length - 1];
  if (!last) return null;
  const byKind = KINDS.map((kind) => ({ kind, minor: last[`${kind}Minor`] })).filter(
    (k) => k.minor !== 0n,
  );
  const points = series.map((p) => ({
    month: parseIsoDate(p.month).m,
    netMinor: p.assetsMinor - p.debtsMinor,
  }));
  const first = points[0];
  const end = points[points.length - 1];
  return {
    assetsMinor: last.assetsMinor,
    debtsMinor: last.debtsMinor,
    netMinor: last.assetsMinor - last.debtsMinor,
    byKind,
    points,
    changeMinor: first && end && points.length > 1 ? end.netMinor - first.netMinor : null,
  };
}
