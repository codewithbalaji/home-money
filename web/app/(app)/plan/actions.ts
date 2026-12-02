"use server";

import {
  createGoal,
  deleteGoal,
  listGoals,
  updateGoal,
  upsertBudget,
} from "@home-money/backend/api";
import { toMinor } from "@home-money/backend/money";
import { makeBudgetSchema, makeGoalSchema } from "@home-money/backend/schemas";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { ActionResult } from "@/components/settings/action-result";
import {
  apiClient,
  failFromError,
  failFromZod,
  failWith,
  requireContext,
} from "@/components/settings/server";

const refresh = () => {
  revalidatePath("/plan");
  revalidatePath("/");
};

async function guard<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    return failFromError(e);
  }
}

export async function saveBudgetAction(input: {
  categoryId: string;
  month: string;
  limit: string;
}): Promise<ActionResult> {
  return guard(async () => {
    const ctx = await requireContext();
    const p = makeBudgetSchema(ctx.household.currency_code).safeParse(input);
    if (!p.success) return failFromZod(p.error);
    await upsertBudget(await apiClient(), {
      categoryId: p.data.categoryId,
      month: p.data.month,
      limitMinor: p.data.limit,
    });
    refresh();
    return { ok: true };
  });
}

export async function deleteBudgetAction(categoryId: string, month: string): Promise<ActionResult> {
  return guard(async () => {
    await requireContext();
    const { error } = await (await apiClient())
      .from("budgets")
      .delete()
      .eq("category_id", categoryId)
      .eq("month", month);
    if (error) return failWith("generic");
    refresh();
    return { ok: true };
  });
}

export interface GoalFormInput {
  id?: string;
  name: string;
  target: string;
  targetOn: string;
  debtId: string;
  saved: string;
}

export async function saveGoalAction(input: GoalFormInput): Promise<ActionResult> {
  return guard(async () => {
    const ctx = await requireContext();
    const p = makeGoalSchema(ctx.household.currency_code).safeParse({
      name: input.name,
      target: input.target,
      targetOn: input.targetOn || null,
      debtId: input.debtId || null,
      saved: input.saved || "0",
    });
    if (!p.success) return failFromZod(p.error);
    const client = await apiClient();
    const body = {
      name: p.data.name,
      targetMinor: p.data.target,
      targetOn: p.data.targetOn ?? null,
      debtId: p.data.debtId ?? null,
      savedMinor: p.data.saved,
    };
    if (input.id) await updateGoal(client, input.id, body);
    else await createGoal(client, body);
    refresh();
    return { ok: true };
  });
}

/** Adds to the manually saved amount (not for debt-linked goals: their progress is the debt). */
export async function addGoalSavedAction(id: string, amount: string): Promise<ActionResult> {
  return guard(async () => {
    const ctx = await requireContext();
    const bad = async () => ({
      ok: false as const,
      fieldErrors: { amount: (await getTranslations("validation"))("amount.invalid") },
    });
    let add: bigint;
    try {
      add = toMinor(amount.trim(), ctx.household.currency_code);
    } catch {
      return bad();
    }
    if (add <= 0n) return bad();
    const client = await apiClient();
    const goal = (await listGoals(client)).find((g) => g.id === id);
    if (!goal) return failWith("not_found");
    await updateGoal(client, id, { savedMinor: goal.savedMinor + add });
    refresh();
    return { ok: true };
  });
}

export async function setGoalStatusAction(
  id: string,
  status: "active" | "achieved" | "archived",
): Promise<ActionResult> {
  return guard(async () => {
    await requireContext();
    await updateGoal(await apiClient(), id, { status });
    refresh();
    return { ok: true };
  });
}

export async function deleteGoalAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    await requireContext();
    await deleteGoal(await apiClient(), id);
    refresh();
    return { ok: true };
  });
}
