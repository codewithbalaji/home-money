"use server";

import {
  createHousehold,
  createInvite,
  createWallet,
  joinHousehold,
  listWallets,
  updateWallet,
} from "@home-money/backend/api";
import { fromMinor } from "@home-money/backend/money";
import { makeWalletSchema } from "@home-money/backend/schemas";
import { redirect } from "next/navigation";
import {
  type CreateHouseholdForm,
  createHouseholdForm,
  type JoinForm,
  joinForm,
  type WalletRowInput,
} from "@/components/onboarding/schemas";
import type { ActionResult } from "@/components/settings/action-result";
import {
  apiClient,
  failFromError,
  failFromZod,
  failWith,
  loadContext,
} from "@/components/settings/server";

export interface OnboardingWallet {
  id: string;
  name: string;
  kind: "cash" | "bank" | "card" | "other";
  openingBalance: string;
}

export async function createHouseholdAction(
  input: CreateHouseholdForm,
): Promise<ActionResult<{ currency: string; wallets: OnboardingWallet[] }>> {
  const parsed = createHouseholdForm.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const client = await apiClient();
    await createHousehold(client, parsed.data);
    const wallets = await listWallets(client);
    return {
      ok: true,
      data: {
        currency: parsed.data.currencyCode,
        wallets: wallets.map((w) => ({
          id: w.id,
          name: w.name,
          kind: w.kind,
          openingBalance: fromMinor(w.openingBalanceMinor, parsed.data.currencyCode),
        })),
      },
    };
  } catch (e) {
    return failFromError(e);
  }
}

export async function saveWalletsAction(
  rows: WalletRowInput[],
): Promise<ActionResult<{ inviteCode: string | null }>> {
  const ctx = await loadContext();
  if (!ctx) return failWith("not_in_household");
  const schema = makeWalletSchema(ctx.household.currency_code);
  const parsedRows = [];
  for (const row of rows) {
    if (!row.id && row.name.trim() === "") continue; // blank extra row: ignore
    const p = schema.safeParse(row);
    if (!p.success) return failFromZod(p.error);
    parsedRows.push({ id: row.id, ...p.data });
  }
  try {
    const client = await apiClient();
    for (const r of parsedRows) {
      if (r.id) {
        await updateWallet(client, r.id, {
          name: r.name,
          kind: r.kind,
          openingBalanceMinor: r.openingBalance,
        });
      } else {
        await createWallet(client, {
          name: r.name,
          kind: r.kind,
          memberId: ctx.member.id,
          openingBalanceMinor: r.openingBalance,
        });
      }
    }
    let inviteCode: string | null = null;
    try {
      inviteCode = await createInvite(client);
    } catch {
      inviteCode = null;
    }
    return { ok: true, data: { inviteCode } };
  } catch (e) {
    return failFromError(e);
  }
}

export async function joinHouseholdAction(input: JoinForm): Promise<ActionResult> {
  const parsed = joinForm.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    await joinHousehold(await apiClient(), parsed.data.code, parsed.data.displayName);
  } catch (e) {
    return failFromError(e);
  }
  redirect("/");
}
