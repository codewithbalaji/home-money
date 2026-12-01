import type { HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";
import { fromDb, toDb } from "./money";

export interface BudgetRecord {
  id: string;
  categoryId: string;
  /** First day of the month, YYYY-MM-01. */
  month: string;
  limitMinor: bigint;
}

const BUDGET_COLUMNS = "id, category_id, month, limit_minor";

function mapBudget(b: {
  id: string;
  category_id: string;
  month: string;
  limit_minor: number;
}): BudgetRecord {
  return { id: b.id, categoryId: b.category_id, month: b.month, limitMinor: fromDb(b.limit_minor) };
}

/** Budgets of one month (`month` = YYYY-MM-01). */
export async function listBudgets(client: HomeMoneyClient, month: string): Promise<BudgetRecord[]> {
  return unwrap(await client.from("budgets").select(BUDGET_COLUMNS).eq("month", month)).map(
    mapBudget,
  );
}

/** Create or replace the limit for (category, month). */
export async function upsertBudget(
  client: HomeMoneyClient,
  input: { categoryId: string; month: string; limitMinor: bigint },
): Promise<BudgetRecord> {
  return mapBudget(
    unwrap(
      await client
        .from("budgets")
        .upsert(
          {
            category_id: input.categoryId,
            month: input.month,
            limit_minor: toDb(input.limitMinor),
          },
          { onConflict: "household_id,category_id,month" },
        )
        .select(BUDGET_COLUMNS)
        .single(),
    ),
  );
}

export async function deleteBudget(client: HomeMoneyClient, id: string): Promise<void> {
  unwrap(await client.from("budgets").delete().eq("id", id).select("id").single());
}

export interface BudgetVsActual {
  categoryId: string;
  categoryName: string;
  icon: string;
  groupKey: string;
  limitMinor: bigint;
  actualMinor: bigint;
  /** limit - actual (negative = over budget). */
  remainingMinor: bigint;
  /** Percent of the limit used, one decimal (can exceed 100). */
  pctUsed: number;
}

/**
 * Budgeted categories for [from, to]: limits of the budget months whose cycle starts in the range
 * (cycle start = month + cycle_start_day - 1), actuals = expenses in the range. Over-budget first.
 */
export async function budgetVsActual(
  client: HomeMoneyClient,
  range: { from: string; to: string },
): Promise<BudgetVsActual[]> {
  return unwrap(await client.rpc("budget_vs_actual", { p_from: range.from, p_to: range.to })).map(
    (r) => ({
      categoryId: r.category_id,
      categoryName: r.category_name,
      icon: r.icon,
      groupKey: r.group_key,
      limitMinor: fromDb(r.limit_minor),
      actualMinor: fromDb(r.actual_minor),
      remainingMinor: fromDb(r.remaining_minor),
      pctUsed: Number(r.pct_used),
    }),
  );
}
