"use server";

import { createAsset, deleteAsset, updateAsset, updateGoldRate } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { toMinor } from "@home-money/backend/money";
import { makeAssetSchema } from "@home-money/backend/schemas";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";

import { goldInputToGrams } from "@/components/net-worth/gold";
import type { ActionResult } from "@/components/settings/action-result";
import {
  apiClient,
  failFromError,
  failFromZod,
  failWith,
  requireContext,
} from "@/components/settings/server";

const refresh = () => revalidatePath("/net-worth");

async function guard<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    return failFromError(e);
  }
}

export interface AssetFormInput {
  id?: string;
  kind: string;
  name: string;
  /** Non-gold: the value. */
  value: string;
  /** Gold: quantity in the household gold unit. */
  goldQty: string;
  goldPurity: string;
  status: string;
}

export async function saveAssetAction(input: AssetFormInput): Promise<ActionResult> {
  return guard(async () => {
    const ctx = await requireContext();
    const isGold = input.kind === "gold";
    const grams = isGold ? goldInputToGrams(input.goldQty, ctx.settings.gold_unit) : null;
    const p = makeAssetSchema(ctx.household.currency_code).safeParse({
      kind: input.kind,
      name: input.name,
      value: isGold ? undefined : input.value,
      goldGrams: isGold ? (grams ?? "") : null,
      goldPurity: isGold ? Number(input.goldPurity) || null : null,
      status: input.status || "held",
      valuedOn: todayIn(ctx.household.timezone),
    });
    if (!p.success) {
      const r = await failFromZod(p.error);
      // The form calls the grams field "goldQty".
      if (r.fieldErrors?.goldGrams) r.fieldErrors.goldQty = r.fieldErrors.goldGrams;
      return r;
    }
    const d = p.data;
    const client = await apiClient();
    const body = {
      kind: d.kind,
      name: d.name,
      valueMinor: d.value,
      goldGrams: d.goldGrams ?? null,
      goldPurity: d.goldPurity ?? null,
      status: d.status,
      valuedOn: d.valuedOn,
    };
    if (input.id) await updateAsset(client, input.id, body);
    else await createAsset(client, body);
    refresh();
    return { ok: true };
  });
}

export async function deleteAssetAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    await requireContext();
    await deleteAsset(await apiClient(), id);
    refresh();
    return { ok: true };
  });
}

/** Admin only (the RPC enforces it too). Rates are per gram, in the household currency. */
export async function updateGoldRateAction(input: {
  rate22: string;
  rate24: string;
}): Promise<ActionResult<{ revalued: number }>> {
  return guard(async () => {
    const ctx = await requireContext();
    if (ctx.member.role !== "admin") return failWith("not_admin");
    const parse = (s: string): bigint | undefined | null => {
      if (!s.trim()) return undefined;
      try {
        const v = toMinor(s.replace(/,/g, "").trim(), ctx.household.currency_code);
        return v > 0n ? v : null;
      } catch {
        return null;
      }
    };
    const r22 = parse(input.rate22);
    const r24 = parse(input.rate24);
    const msg = (await getTranslations("validation"))("amount.invalid");
    const errors: Record<string, string> = {};
    if (r22 === null || (r22 === undefined && r24 === undefined)) errors.rate22 = msg;
    if (r24 === null) errors.rate24 = msg;
    if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors };
    const revalued = await updateGoldRate(await apiClient(), {
      rate22kMinorPerG: r22 ?? undefined,
      rate24kMinorPerG: r24 ?? undefined,
    });
    refresh();
    revalidatePath("/settings/household");
    return { ok: true, data: { revalued } };
  });
}
