"use server";

import { adjustBalanceCheck, recordBalanceCheck } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { makeBalanceCheckSchema } from "@home-money/backend/schemas";
import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/components/settings/action-result";
import {
  apiClient,
  failFromError,
  failFromZod,
  requireContext,
} from "@/components/settings/server";

export interface BalanceCheckOutcome {
  checkId: string;
  expectedMinor: bigint;
  actualMinor: bigint;
  /** expected - actual: positive = money missing. */
  gapMinor: bigint;
}

const refresh = () => {
  revalidatePath("/settings/wallets");
  revalidatePath("/");
  revalidatePath("/reports/unlogged");
};

/** Saves a balance check dated today and returns expected / actual / gap. */
export async function recordBalanceCheckAction(input: {
  walletId: string;
  actual: string;
}): Promise<ActionResult<BalanceCheckOutcome>> {
  try {
    const ctx = await requireContext();
    const p = makeBalanceCheckSchema(ctx.household.currency_code).safeParse({
      walletId: input.walletId,
      checkedOn: todayIn(ctx.household.timezone),
      actual: input.actual,
    });
    if (!p.success) {
      const r = await failFromZod(p.error);
      if (r.fieldErrors?.actual === undefined && r.fieldErrors?.walletId) {
        return { ok: false, error: r.fieldErrors.walletId };
      }
      return r;
    }
    const r = await recordBalanceCheck(await apiClient(), {
      walletId: p.data.walletId,
      checkedOn: p.data.checkedOn,
      actualMinor: p.data.actual,
    });
    refresh();
    return { ok: true, data: r };
  } catch (e) {
    return failFromError(e);
  }
}

/** Books a positive gap as an "Unlogged spend" expense. */
export async function adjustBalanceCheckAction(checkId: string): Promise<ActionResult> {
  try {
    await requireContext();
    await adjustBalanceCheck(await apiClient(), checkId);
    refresh();
    return { ok: true };
  } catch (e) {
    return failFromError(e);
  }
}
