"use server";

import {
  cancelHouseholdDeletion,
  createTransaction,
  deleteMyAccount,
  getAccountDeletionBlocker,
  requestHouseholdDeletion,
} from "@home-money/backend/api";
import { fromMinor } from "@home-money/backend/money";
import { makeTransactionSchema } from "@home-money/backend/schemas";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionResult } from "@/components/settings/action-result";
import { apiClient, failFromError, failWith, requireContext } from "@/components/settings/server";
import { dedupeKey } from "@/lib/csv-import";

/** Rows per Server Action call (the client sends batches; the 2,000-row cap is enforced there and in the UI). */
const IMPORT_BATCH_MAX = 200;
const CONCURRENCY = 10;

const isoDay = z.iso.date();

/** One key (date|amount|note) per stored entry in the range: the client drops file rows that match. */
export async function existingKeysAction(range: {
  from: string;
  to: string;
}): Promise<ActionResult<{ keys: string[] }>> {
  try {
    await requireContext();
    const from = isoDay.safeParse(range.from);
    const to = isoDay.safeParse(range.to);
    if (!from.success || !to.success) return failWith("invalid_argument");
    const { data, error } = await (await apiClient())
      .from("transactions")
      .select("occurred_on, amount_minor, note")
      .is("deleted_at", null)
      .gte("occurred_on", from.data)
      .lte("occurred_on", to.data)
      .limit(20_000);
    if (error) return failWith("generic");
    return {
      ok: true,
      data: {
        keys: data.map((r) =>
          dedupeKey({ occurredOn: r.occurred_on, amountMinor: r.amount_minor, note: r.note }),
        ),
      },
    };
  } catch (e) {
    return failFromError(e);
  }
}

export interface ImportRowInput {
  kind: "income" | "expense";
  amountMinor: bigint;
  occurredOn: string;
  walletId: string;
  memberId: string;
  categoryId: string;
  note: string | null;
}

/** Creates up to 200 transactions. Every row is re-validated with the shared schema; failures are reported per index. */
export async function importBatchAction(
  rows: ImportRowInput[],
): Promise<ActionResult<{ created: number; failed: number[] }>> {
  try {
    const ctx = await requireContext();
    if (rows.length === 0 || rows.length > IMPORT_BATCH_MAX) return failWith("invalid_argument");
    const client = await apiClient();
    const schema = makeTransactionSchema(ctx.household.currency_code);
    const failed: number[] = [];
    let created = 0;
    for (let start = 0; start < rows.length; start += CONCURRENCY) {
      await Promise.all(
        rows.slice(start, start + CONCURRENCY).map(async (r, j) => {
          const index = start + j;
          const p = schema.safeParse({
            kind: r.kind,
            amount: fromMinor(BigInt(r.amountMinor), ctx.household.currency_code),
            occurredOn: r.occurredOn,
            walletId: r.walletId,
            memberId: r.memberId,
            categoryId: r.categoryId,
            note: r.note ?? undefined,
          });
          if (!p.success || p.data.kind === "transfer") {
            failed.push(index);
            return;
          }
          try {
            await createTransaction(client, {
              kind: p.data.kind,
              amountMinor: p.data.amount,
              occurredOn: p.data.occurredOn,
              walletId: p.data.walletId,
              memberId: p.data.memberId ?? ctx.member.id,
              categoryId: p.data.categoryId,
              note: p.data.note ?? null,
            });
            created++;
          } catch {
            failed.push(index);
          }
        }),
      );
    }
    revalidatePath("/", "layout");
    return { ok: true, data: { created, failed: failed.sort((a, b) => a - b) } };
  } catch (e) {
    return failFromError(e);
  }
}

/** Admin only. The api checks the typed name; the grace period is 7 days. */
export async function requestHouseholdDeletionAction(input: {
  confirmName: string;
}): Promise<ActionResult> {
  try {
    const ctx = await requireContext();
    if (ctx.member.role !== "admin") return failWith("not_admin");
    await requestHouseholdDeletion(await apiClient(), input.confirmName.trim());
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return failFromError(e);
  }
}

export async function cancelHouseholdDeletionAction(): Promise<ActionResult> {
  try {
    const ctx = await requireContext();
    if (ctx.member.role !== "admin") return failWith("not_admin");
    await cancelHouseholdDeletion(await apiClient());
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return failFromError(e);
  }
}

/** Form action for the banner's Cancel button. */
export async function cancelDeletionFormAction(): Promise<void> {
  await cancelHouseholdDeletionAction();
}

/** 'last_admin' when the user must promote another admin before deleting their account. */
export async function accountBlockerAction(): Promise<
  ActionResult<{ blocker: "last_admin" | null }>
> {
  try {
    await requireContext();
    return { ok: true, data: { blocker: await getAccountDeletionBlocker(await apiClient()) } };
  } catch (e) {
    return failFromError(e);
  }
}

/** Deletes the login (Edge Function with the user's JWT), signs out, and lands on /login with a notice. */
export async function deleteMyAccountAction(input: { confirm: string }): Promise<ActionResult> {
  try {
    await requireContext();
    if (input.confirm.trim() !== "DELETE") return failWith("invalid_argument");
    const client = await apiClient();
    await deleteMyAccount(client);
    await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  } catch (e) {
    return failFromError(e);
  }
  redirect("/login?notice=accountDeleted");
}
