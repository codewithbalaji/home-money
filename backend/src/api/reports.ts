import type { CategoryKind, HomeMoneyClient, WalletKind } from "../supabase";
import { unwrap } from "./errors";
import { fromDb } from "./money";

/** Shared report filter (both bounds inclusive, YYYY-MM-DD). Transfers never count as income/expense. */
export interface ReportFilter {
  from: string;
  to: string;
  walletIds?: string[];
  memberIds?: string[];
  /**
   * Only `cashflowSeries` uses it: 1 = calendar months, 2-28 = cycles starting that day.
   * Omitted = the household's `cycle_start_day`.
   */
  cycleStartDay?: number;
}

function args(f: ReportFilter) {
  return {
    p_from: f.from,
    p_to: f.to,
    p_wallet_ids: f.walletIds?.length ? f.walletIds : undefined,
    p_member_ids: f.memberIds?.length ? f.memberIds : undefined,
  };
}

export interface PeriodSummary {
  incomeMinor: bigint;
  expenseMinor: bigint;
  netMinor: bigint;
  transfersMinor: bigint;
  txnCount: number;
  transferCount: number;
}

export async function periodSummary(
  client: HomeMoneyClient,
  f: ReportFilter,
): Promise<PeriodSummary> {
  const [r] = unwrap(await client.rpc("period_summary", args(f)));
  if (!r) {
    return {
      incomeMinor: 0n,
      expenseMinor: 0n,
      netMinor: 0n,
      transfersMinor: 0n,
      txnCount: 0,
      transferCount: 0,
    };
  }
  return {
    incomeMinor: fromDb(r.income_minor),
    expenseMinor: fromDb(r.expense_minor),
    netMinor: fromDb(r.net_minor),
    transfersMinor: fromDb(r.transfers_minor),
    txnCount: r.txn_count,
    transferCount: r.transfer_count,
  };
}

export interface CashflowMonth {
  month: string; // first day of month, YYYY-MM-DD
  incomeMinor: bigint;
  expenseMinor: bigint;
  fixedExpenseMinor: bigint;
  everydayExpenseMinor: bigint;
  netMinor: bigint;
}

export async function cashflowSeries(
  client: HomeMoneyClient,
  f: ReportFilter,
): Promise<CashflowMonth[]> {
  return unwrap(
    await client.rpc("cashflow_series", { ...args(f), p_cycle_start_day: f.cycleStartDay }),
  ).map((r) => ({
    month: r.month,
    incomeMinor: fromDb(r.income_minor),
    expenseMinor: fromDb(r.expense_minor),
    fixedExpenseMinor: fromDb(r.fixed_expense_minor),
    everydayExpenseMinor: fromDb(r.everyday_expense_minor),
    netMinor: fromDb(r.net_minor),
  }));
}

export interface CategoryTotal {
  categoryId: string;
  name: string;
  icon: string;
  groupKey: string;
  kind: CategoryKind;
  amountMinor: bigint;
  /** Percent of the total of the same kind, one decimal. */
  sharePct: number;
  txnCount: number;
}

export async function categoryBreakdown(
  client: HomeMoneyClient,
  f: ReportFilter,
): Promise<CategoryTotal[]> {
  return unwrap(await client.rpc("category_breakdown", args(f))).map((r) => ({
    categoryId: r.category_id,
    name: r.category_name,
    icon: r.icon,
    groupKey: r.group_key,
    kind: r.kind,
    amountMinor: fromDb(r.amount_minor),
    sharePct: Number(r.share_pct),
    txnCount: r.txn_count,
  }));
}

export interface MemberTotal {
  memberId: string;
  displayName: string;
  color: string;
  incomeMinor: bigint;
  expenseMinor: bigint;
  topCategoryId: string | null;
  topCategoryName: string | null;
}

export async function memberBreakdown(
  client: HomeMoneyClient,
  f: ReportFilter,
): Promise<MemberTotal[]> {
  return unwrap(await client.rpc("member_breakdown", args(f))).map((r) => ({
    memberId: r.member_id,
    displayName: r.display_name,
    color: r.color,
    incomeMinor: fromDb(r.income_minor),
    expenseMinor: fromDb(r.expense_minor),
    topCategoryId: r.top_category_id,
    topCategoryName: r.top_category_name,
  }));
}

export interface DailySpend {
  day: string;
  totalMinor: bigint;
  txnCount: number;
  topCategoryId: string | null;
  topCategoryName: string | null;
}

export async function dailySpend(client: HomeMoneyClient, f: ReportFilter): Promise<DailySpend[]> {
  return unwrap(await client.rpc("daily_spend", args(f))).map((r) => ({
    day: r.day,
    totalMinor: fromDb(r.total_minor),
    txnCount: r.txn_count,
    topCategoryId: r.top_category_id,
    topCategoryName: r.top_category_name,
  }));
}

export interface WalletBalance {
  walletId: string;
  name: string;
  kind: WalletKind;
  memberId: string | null;
  isArchived: boolean;
  openingBalanceMinor: bigint;
  balanceMinor: bigint;
}

/** Balances as of `on` (YYYY-MM-DD); omitted = today in the household timezone. */
export async function walletBalances(
  client: HomeMoneyClient,
  on?: string,
): Promise<WalletBalance[]> {
  return unwrap(await client.rpc("wallet_balances", on ? { p_on: on } : {})).map((r) => ({
    walletId: r.wallet_id,
    name: r.name,
    kind: r.kind,
    memberId: r.member_id,
    isArchived: r.is_archived,
    openingBalanceMinor: fromDb(r.opening_balance_minor),
    balanceMinor: fromDb(r.balance_minor),
  }));
}

export interface IncomeBySourceRow {
  month: string; // first day of month
  categoryId: string;
  categoryName: string;
  amountMinor: bigint;
  txnCount: number;
  /** Per category, across ALL months of the range (zero months included). */
  avgMonthlyMinor: bigint;
  minMonthlyMinor: bigint;
  maxMonthlyMinor: bigint;
}

/** Income per month x income category (zero months filled) with avg/min/max per category. */
export async function incomeBySource(
  client: HomeMoneyClient,
  f: ReportFilter,
): Promise<IncomeBySourceRow[]> {
  return unwrap(await client.rpc("income_by_source", args(f))).map((r) => ({
    month: r.month,
    categoryId: r.category_id,
    categoryName: r.category_name,
    amountMinor: fromDb(r.amount_minor),
    txnCount: r.txn_count,
    avgMonthlyMinor: fromDb(r.avg_monthly_minor),
    minMonthlyMinor: fromDb(r.min_monthly_minor),
    maxMonthlyMinor: fromDb(r.max_monthly_minor),
  }));
}

export interface MemberCategoryCell {
  memberId: string;
  displayName: string;
  categoryId: string;
  categoryName: string;
  kind: CategoryKind;
  amountMinor: bigint;
  txnCount: number;
}

/** Member x category totals (income and expense; non-zero cells only). */
export async function memberCategoryMatrix(
  client: HomeMoneyClient,
  f: ReportFilter,
): Promise<MemberCategoryCell[]> {
  return unwrap(await client.rpc("member_category_matrix", args(f))).map((r) => ({
    memberId: r.member_id,
    displayName: r.display_name,
    categoryId: r.category_id,
    categoryName: r.category_name,
    kind: r.kind,
    amountMinor: fromDb(r.amount_minor),
    txnCount: r.txn_count,
  }));
}

export interface PivotYearRow {
  categoryId: string;
  categoryName: string;
  groupKey: string;
  kind: CategoryKind;
  /** 12 amounts; index 0 = the month of `fyStart`. */
  monthTotalsMinor: bigint[];
  totalMinor: bigint;
  /** total / months elapsed so far in the year (12 for a finished year). */
  avgMinor: bigint;
}

/** Year summary for the 12 months starting at the month of `fyStart` (YYYY-MM-DD). */
export async function pivotYear(client: HomeMoneyClient, fyStart: string): Promise<PivotYearRow[]> {
  return unwrap(await client.rpc("pivot_year", { p_fy_start: fyStart })).map((r) => ({
    categoryId: r.category_id,
    categoryName: r.category_name,
    groupKey: r.group_key,
    kind: r.kind,
    monthTotalsMinor: r.month_totals.map((n) => fromDb(n)),
    totalMinor: fromDb(r.total_minor),
    avgMinor: fromDb(r.avg_minor),
  }));
}
