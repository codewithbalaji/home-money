"use server";

import { createBill, deleteBill, markBillPaid, updateBill } from "@home-money/backend/api";
import { toMinor } from "@home-money/backend/money";
import { makeBillSchema } from "@home-money/backend/schemas";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type ActionResult, InvalidInput, runAction, zodFields } from "@/lib/action-result";

const uuid = z.guid();

export interface BillFormData {
  name: string;
  categoryId: string;
  /** Major units, as typed. */
  amount: string;
  isAmountVariable: boolean;
  frequency: "monthly" | "bimonthly" | "quarterly" | "yearly" | "once";
  nextDueOn: string;
  defaultWalletId: string;
  debtId: string;
  remindDaysBefore: number;
  isActive: boolean;
}

function refresh() {
  revalidatePath("/bills");
  revalidatePath("/loans");
  revalidatePath("/");
}

/** Create (`id` null) or update a bill. The due day follows the first due date. */
export async function saveBillAction(
  id: string | null,
  form: BillFormData,
): Promise<ActionResult<null>> {
  return runAction(async ({ client, currency }) => {
    const parsed = makeBillSchema(currency).safeParse({
      ...form,
      dueDay: Number(form.nextDueOn.slice(8, 10)),
      defaultWalletId: form.defaultWalletId || null,
      debtId: form.debtId || null,
    });
    if (!parsed.success) throw new InvalidInput(zodFields(parsed.error));
    const { amount, ...rest } = parsed.data;
    const input = {
      ...rest,
      amountMinor: amount,
      defaultWalletId: rest.defaultWalletId ?? null,
      debtId: rest.debtId ?? null,
    };
    if (id) await updateBill(client, uuid.parse(id), input);
    else await createBill(client, input);
    refresh();
    return null;
  });
}

export async function deleteBillAction(id: string): Promise<ActionResult<null>> {
  return runAction(async ({ client }) => {
    await deleteBill(client, uuid.parse(id));
    refresh();
    return null;
  });
}

export interface MarkPaidData {
  billId: string;
  amount: string;
  walletId: string;
  occurredOn: string;
  note: string;
  /** Debt-linked bills only. */
  principal?: string;
  interest?: string;
}

/** Records the payment and advances the due date. Returns the new due date for the toast. */
export async function markBillPaidAction(
  d: MarkPaidData,
): Promise<ActionResult<{ nextDueOn: string; isActive: boolean }>> {
  return runAction(async ({ client, currency }) => {
    const fields: Record<string, string> = {};
    const money = (key: string, value: string | undefined, positive: boolean) => {
      try {
        const m = toMinor((value ?? "").trim(), currency);
        if (positive && m <= 0n) fields[key] = "validation.amount.positive";
        return m;
      } catch {
        fields[key] = (value ?? "").trim()
          ? "validation.amount.invalid"
          : "validation.amount.required";
        return 0n;
      }
    };
    const amount = money("amount", d.amount, true);
    const split = d.principal !== undefined && d.interest !== undefined;
    const principal = split ? money("principal", d.principal, false) : undefined;
    const interest = split ? money("interest", d.interest, false) : undefined;
    if (!z.iso.date().safeParse(d.occurredOn).success)
      fields.occurredOn = "validation.date.invalid";
    if (!uuid.safeParse(d.walletId).success) fields.walletId = "validation.id.invalid";
    if (d.note.length > 200) fields.note = "validation.note.tooLong";
    if (principal !== undefined && interest !== undefined && principal + interest !== amount)
      fields.principal = "validation.debtPayment.splitMismatch";
    if (Object.keys(fields).length > 0) throw new InvalidInput(fields);
    const r = await markBillPaid(client, uuid.parse(d.billId), {
      amountMinor: amount,
      walletId: d.walletId,
      occurredOn: d.occurredOn,
      note: d.note.trim() || undefined,
      principalMinor: principal,
      interestMinor: interest,
    });
    refresh();
    revalidatePath("/transactions");
    return { nextDueOn: r.nextDueOn, isActive: r.isActive };
  });
}
