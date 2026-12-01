import type { IsoDate } from "@home-money/backend/dates";
import { addDays, parseIsoDate } from "@home-money/backend/dates";

import { plainAmount } from "@/lib/csv";

/** Pure data -> table/CSV mappings for the Phase 2-3 reports. Money stays in minor units (bigint). */

export type CsvTable = { header: string[]; rows: string[][] };

export function minBig(xs: bigint[]): bigint {
  let m = xs[0] ?? 0n;
  for (const x of xs) if (x < m) m = x;
  return m;
}

export function maxBig(xs: bigint[]): bigint {
  let m = xs[0] ?? 0n;
  for (const x of xs) if (x > m) m = x;
  return m;
}

// ---------------------------------------------------------------- members

export interface MatrixCellIn {
  memberId: string;
  displayName: string;
  categoryId: string;
  categoryName: string;
  kind: string;
  amountMinor: bigint;
}

export interface MemberMatrix {
  members: { id: string; name: string; total: bigint }[];
  categories: { id: string; name: string; total: bigint }[];
  /** `${memberId}:${categoryId}` -> amount */
  cells: Map<string, bigint>;
  grand: bigint;
}

/** Expense cells only; members and categories sorted by total, biggest first. */
export function buildMemberMatrix(cells: MatrixCellIn[]): MemberMatrix {
  const members = new Map<string, { id: string; name: string; total: bigint }>();
  const categories = new Map<string, { id: string; name: string; total: bigint }>();
  const map = new Map<string, bigint>();
  let grand = 0n;
  for (const c of cells) {
    if (c.kind !== "expense") continue;
    const m = members.get(c.memberId) ?? { id: c.memberId, name: c.displayName, total: 0n };
    m.total += c.amountMinor;
    members.set(c.memberId, m);
    const k = categories.get(c.categoryId) ?? { id: c.categoryId, name: c.categoryName, total: 0n };
    k.total += c.amountMinor;
    categories.set(c.categoryId, k);
    const key = `${c.memberId}:${c.categoryId}`;
    map.set(key, (map.get(key) ?? 0n) + c.amountMinor);
    grand += c.amountMinor;
  }
  const byTotal = <T extends { total: bigint }>(a: T, b: T) => Number(b.total - a.total);
  return {
    members: [...members.values()].sort(byTotal),
    categories: [...categories.values()].sort(byTotal),
    cells: map,
    grand,
  };
}

/** Keep the biggest `limit` categories as stacks and fold the rest into one "other" stack. */
export function stackedByMember(
  matrix: MemberMatrix,
  limit: number,
): {
  stacks: { key: string; name: string }[];
  rows: Record<string, number | string>[];
  hasOther: boolean;
} {
  const top = matrix.categories.slice(0, limit);
  const rest = matrix.categories.slice(limit);
  const stacks = top.map((c) => ({ key: c.id, name: c.name }));
  const rows = matrix.members.map((m) => {
    const row: Record<string, number | string> = { label: m.name };
    let other = 0n;
    for (const c of top) row[c.id] = Number(matrix.cells.get(`${m.id}:${c.id}`) ?? 0n);
    for (const c of rest) other += matrix.cells.get(`${m.id}:${c.id}`) ?? 0n;
    row.other = Number(other);
    return row;
  });
  return { stacks, rows, hasOther: rest.length > 0 };
}

export function membersCsv(
  matrix: MemberMatrix,
  labels: { member: string; total: string },
  decimals: number,
): CsvTable {
  return {
    header: [labels.member, ...matrix.categories.map((c) => c.name), labels.total],
    rows: [
      ...matrix.members.map((m) => [
        m.name,
        ...matrix.categories.map((c) =>
          plainAmount(matrix.cells.get(`${m.id}:${c.id}`) ?? 0n, decimals),
        ),
        plainAmount(m.total, decimals),
      ]),
      [
        labels.total,
        ...matrix.categories.map((c) => plainAmount(c.total, decimals)),
        plainAmount(matrix.grand, decimals),
      ],
    ],
  };
}

// ----------------------------------------------------------------- income

export interface IncomeRowIn {
  month: string;
  categoryId: string;
  categoryName: string;
  amountMinor: bigint;
  avgMonthlyMinor: bigint;
  minMonthlyMinor: bigint;
  maxMonthlyMinor: bigint;
}

export interface IncomeTable {
  months: string[];
  sources: {
    id: string;
    name: string;
    byMonth: bigint[];
    avg: bigint;
    min: bigint;
    max: bigint;
  }[];
  monthTotals: bigint[];
  overall: { avg: bigint; min: bigint; max: bigint; total: bigint };
}

export function buildIncomeTable(rows: IncomeRowIn[]): IncomeTable {
  const months = [...new Set(rows.map((r) => r.month))].sort();
  const idx = new Map(months.map((m, i) => [m, i]));
  const src = new Map<string, IncomeTable["sources"][number]>();
  for (const r of rows) {
    const s = src.get(r.categoryId) ?? {
      id: r.categoryId,
      name: r.categoryName,
      byMonth: months.map(() => 0n),
      avg: r.avgMonthlyMinor,
      min: r.minMonthlyMinor,
      max: r.maxMonthlyMinor,
    };
    s.byMonth[idx.get(r.month) ?? 0] = r.amountMinor;
    src.set(r.categoryId, s);
  }
  const sources = [...src.values()].sort((a, b) => Number(b.avg - a.avg));
  const monthTotals = months.map((_, i) => sources.reduce((s, x) => s + (x.byMonth[i] ?? 0n), 0n));
  const total = monthTotals.reduce((s, n) => s + n, 0n);
  const n = BigInt(Math.max(months.length, 1));
  return {
    months,
    sources,
    monthTotals,
    overall: {
      avg: total / n,
      min: minBig(monthTotals),
      max: maxBig(monthTotals),
      total,
    },
  };
}

export function incomeCsv(
  t: IncomeTable,
  labels: { month: string; total: string; avg: string; min: string; max: string },
  monthLabel: (iso: string) => string,
  decimals: number,
): CsvTable {
  const p = (n: bigint) => plainAmount(n, decimals);
  return {
    header: [labels.month, ...t.sources.map((s) => s.name), labels.total],
    rows: [
      ...t.months.map((m, i) => [
        monthLabel(m),
        ...t.sources.map((s) => p(s.byMonth[i] ?? 0n)),
        p(t.monthTotals[i] ?? 0n),
      ]),
      [labels.avg, ...t.sources.map((s) => p(s.avg)), p(t.overall.avg)],
      [labels.min, ...t.sources.map((s) => p(s.min)), p(t.overall.min)],
      [labels.max, ...t.sources.map((s) => p(s.max)), p(t.overall.max)],
    ],
  };
}

// ------------------------------------------------------------------ daily

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

/** 0 = no spend; 1-4 = quartiles of the busiest day (<=25%, <=50%, <=75%, above). */
export function heatBucket(value: number, max: number): HeatLevel {
  if (value <= 0 || max <= 0) return 0;
  const r = value / max;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

/** Day of week 0 (Sunday) - 6 for a calendar date. */
export function weekdayOf(iso: IsoDate): number {
  const { y, m, d } = parseIsoDate(iso);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export interface DayIn {
  day: string;
  totalMinor: bigint;
}

/**
 * Average spend per weekday over [from, to], counting days with no spending as zero.
 * Index 0 = Sunday. `days` = how many such weekdays the range holds.
 */
export function weekdayAverages(
  days: DayIn[],
  from: IsoDate,
  to: IsoDate,
): { weekday: number; avgMinor: bigint; days: number }[] {
  const sums = Array.from({ length: 7 }, () => 0n);
  const counts = Array.from({ length: 7 }, () => 0);
  for (let d = from; d <= to; d = addDays(d, 1))
    counts[weekdayOf(d)] = (counts[weekdayOf(d)] ?? 0) + 1;
  for (const r of days) {
    const w = weekdayOf(r.day);
    sums[w] = (sums[w] ?? 0n) + r.totalMinor;
  }
  return sums.map((s, w) => ({
    weekday: w,
    days: counts[w] ?? 0,
    avgMinor: (counts[w] ?? 0) > 0 ? s / BigInt(counts[w] ?? 1) : 0n,
  }));
}

export interface HeatCell {
  day: IsoDate;
  /** Row 0-6 in the user's week order. */
  row: number;
  /** Column (week) index. */
  col: number;
  totalMinor: bigint;
  level: HeatLevel;
}

/** Calendar grid for [from, to]: one column per week, one row per weekday (`weekStart` 0 = Sunday). */
export function buildHeatGrid(
  days: DayIn[],
  from: IsoDate,
  to: IsoDate,
  weekStart: number,
): { cells: HeatCell[]; cols: number; max: bigint } {
  const byDay = new Map(days.map((d) => [d.day, d.totalMinor]));
  let max = 0n;
  for (const v of byDay.values()) if (v > max) max = v;
  const cells: HeatCell[] = [];
  let col = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const row = (weekdayOf(d) - weekStart + 7) % 7;
    if (row === 0 && d !== from) col += 1;
    const total = byDay.get(d) ?? 0n;
    cells.push({
      day: d,
      row,
      col,
      totalMinor: total,
      level: heatBucket(Number(total), Number(max)),
    });
  }
  return { cells, cols: col + 1, max };
}

export function dailyCsv(
  days: { day: string; totalMinor: bigint; txnCount: number; topCategoryName: string | null }[],
  labels: { date: string; total: string; entries: string; top: string },
  decimals: number,
): CsvTable {
  return {
    header: [labels.date, labels.total, labels.entries, labels.top],
    rows: days.map((d) => [
      d.day,
      plainAmount(d.totalMinor, decimals),
      String(d.txnCount),
      d.topCategoryName ?? "",
    ]),
  };
}

// ------------------------------------------------------------------ debts

export interface DebtIn {
  name: string;
  outstandingMinor: bigint;
  interestRateBps: number | null;
  emiMinor: bigint | null;
  paidPct: number;
  estPayoffOn: string | null;
}

export const ratePct = (bps: number | null): string => (bps === null ? "" : (bps / 100).toFixed(2));

export function debtsCsv(
  rows: DebtIn[],
  labels: {
    debt: string;
    outstanding: string;
    rate: string;
    emi: string;
    paid: string;
    payoff: string;
  },
  decimals: number,
): CsvTable {
  return {
    header: [labels.debt, labels.outstanding, labels.rate, labels.emi, labels.paid, labels.payoff],
    rows: rows.map((r) => [
      r.name,
      plainAmount(r.outstandingMinor, decimals),
      ratePct(r.interestRateBps),
      r.emiMinor === null ? "" : plainAmount(r.emiMinor, decimals),
      r.paidPct.toFixed(1),
      r.estPayoffOn ?? "",
    ]),
  };
}

/** Pivot the outstanding series to one row per month with a key per debt (for the line chart). */
export function outstandingRows(
  points: { month: string; debtId: string; debtName: string; outstandingMinor: bigint }[],
): { series: { key: string; name: string }[]; rows: Record<string, number | string>[] } {
  const series = new Map<string, string>();
  const byMonth = new Map<string, Record<string, number | string>>();
  for (const p of points) {
    series.set(p.debtId, p.debtName);
    const row = byMonth.get(p.month) ?? { month: p.month };
    row[p.debtId] = Number(p.outstandingMinor);
    byMonth.set(p.month, row);
  }
  return {
    series: [...series].map(([key, name]) => ({ key, name })),
    rows: [...byMonth.values()].sort((a, b) => String(a.month).localeCompare(String(b.month))),
  };
}

// --------------------------------------------------------------- unlogged

export interface GapIn {
  walletName: string;
  checkedOn: string;
  expectedMinor: bigint;
  actualMinor: bigint;
  gapMinor: bigint;
}

/** Gap = expected - actual: positive means money went unrecorded. Only those count as unexplained. */
export function unexplainedTotal(rows: { gapMinor: bigint }[]): bigint {
  return rows.reduce((s, r) => (r.gapMinor > 0n ? s + r.gapMinor : s), 0n);
}

/** Unexplained money as a percent of income (one decimal); null when there is no income. */
export function unexplainedPct(unexplained: bigint, income: bigint): number | null {
  if (income <= 0n) return null;
  return Math.round((Number(unexplained) / Number(income)) * 1000) / 10;
}

export function unloggedCsv(
  rows: GapIn[],
  labels: { wallet: string; date: string; expected: string; actual: string; gap: string },
  decimals: number,
): CsvTable {
  return {
    header: [labels.wallet, labels.date, labels.expected, labels.actual, labels.gap],
    rows: rows.map((r) => [
      r.walletName,
      r.checkedOn,
      plainAmount(r.expectedMinor, decimals),
      plainAmount(r.actualMinor, decimals),
      plainAmount(r.gapMinor, decimals),
    ]),
  };
}

// ---------------------------------------------------------------- budgets

export type BudgetState = "ok" | "warning" | "over";

/** Warning from 80% of the limit, over above 100%. */
export function budgetState(pctUsed: number): BudgetState {
  if (pctUsed > 100) return "over";
  if (pctUsed >= 80) return "warning";
  return "ok";
}

export function budgetsCsv(
  rows: {
    categoryName: string;
    limitMinor: bigint;
    actualMinor: bigint;
    remainingMinor: bigint;
    pctUsed: number;
  }[],
  labels: { category: string; budget: string; actual: string; left: string; used: string },
  decimals: number,
): CsvTable {
  return {
    header: [labels.category, labels.budget, labels.actual, labels.left, labels.used],
    rows: rows.map((r) => [
      r.categoryName,
      plainAmount(r.limitMinor, decimals),
      plainAmount(r.actualMinor, decimals),
      plainAmount(r.remainingMinor, decimals),
      r.pctUsed.toFixed(1),
    ]),
  };
}

// ------------------------------------------------------------------- year

export interface YearRowIn {
  categoryName: string;
  kind: string;
  monthTotalsMinor: bigint[];
  totalMinor: bigint;
  avgMinor: bigint;
}

/** Sum a set of year rows month by month. */
export function sumYearRows(rows: YearRowIn[]): bigint[] {
  return Array.from({ length: 12 }, (_, i) =>
    rows.reduce((s, r) => s + (r.monthTotalsMinor[i] ?? 0n), 0n),
  );
}

export function yearCsv(
  rows: YearRowIn[],
  labels: {
    category: string;
    total: string;
    avg: string;
    net: string;
    income: string;
    expense: string;
  },
  monthHeads: string[],
  decimals: number,
): CsvTable {
  const p = (n: bigint) => plainAmount(n, decimals);
  const income = rows.filter((r) => r.kind === "income");
  const expense = rows.filter((r) => r.kind === "expense");
  const line = (name: string, months: bigint[], total: bigint, avg: bigint) => [
    name,
    ...months.map(p),
    p(total),
    p(avg),
  ];
  const sum = (rs: YearRowIn[]) => rs.reduce((s, r) => s + r.totalMinor, 0n);
  const avg = (rs: YearRowIn[]) => rs.reduce((s, r) => s + r.avgMinor, 0n);
  const inM = sumYearRows(income);
  const exM = sumYearRows(expense);
  return {
    header: [labels.category, ...monthHeads, labels.total, labels.avg],
    rows: [
      ...income.map((r) => line(r.categoryName, r.monthTotalsMinor, r.totalMinor, r.avgMinor)),
      line(labels.income, inM, sum(income), avg(income)),
      ...expense.map((r) => line(r.categoryName, r.monthTotalsMinor, r.totalMinor, r.avgMinor)),
      line(labels.expense, exM, sum(expense), avg(expense)),
      line(
        labels.net,
        inM.map((v, i) => v - (exM[i] ?? 0n)),
        sum(income) - sum(expense),
        avg(income) - avg(expense),
      ),
    ],
  };
}

/** Start date of the financial year for the `?fy=` param (any date inside it); default = current. */
export function resolveFyStart(
  param: string | null | undefined,
  today: IsoDate,
  fyStartOf: (d: IsoDate) => IsoDate,
): IsoDate {
  const current = fyStartOf(today);
  if (!param || !/^\d{4}-\d{2}-\d{2}$/.test(param)) return current;
  const start = fyStartOf(param);
  return [start, current].sort()[0] as IsoDate;
}
