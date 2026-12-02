"use server";

import { createDebt, recordDebtPayment, updateDebt } from "@home-money/backend/api";
import { toMinor } from "@home-money/backend/money";
import { makeDebtSchema } from "@home-money/backend/schemas";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type ActionResult, InvalidInput, runAction, zodFields } from "@/lib/action-result";

const uuid = z.guid();

export interface DebtFormData {
  kind: "home_loan" | "gold_loan" | "personal_loan" | "emi" | "friend" | "other";
  name: string;
  lender: string;
  /** Major units, as typed; "" = not set. */
  principal: string;
  outstanding: string;
  /** Percent a year as typed, e.g. "9.5"; "" = interest-free. */
  ratePercent: string;
  emi: string;
  tenureMonths: string;
  startOn: string;
  dueOn: string;
  auctionOn: string;
  pledgedAssetId: string;
  status: "active" | "closed";
}

function refresh(id?: string) {
  revalidatePath("/loans");
  if (id) revalidatePath(`/loans/${id}`);
  revalidatePath("/bills");
  revalidatePath("/");
}

const blank = (s: string) => (s.trim() === "" ? undefined : s.trim());

/** "9.5" -> 950 bps. NaN when not a plain number. */
function percentToBps(s: string): number {
  return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : Number.NaN;
}

/** Create (`id` null) or update a debt. */
export async function saveDebtAction(
  id: string | null,
  f: DebtFormData,
): Promise<ActionResult<{ id: string }>> {
  return runAction(async ({ client, currency }) => {
    const rate = blank(f.ratePercent);
    const parsed = makeDebtSchema(currency).safeParse({
      kind: f.kind,
      name: f.name.trim(),
      lender: blank(f.lender),
      principal: f.principal.trim(),
      outstanding: blank(f.outstanding),
      interestRateBps: rate === undefined ? null : percentToBps(rate),
      emi: blank(f.emi) ?? null,
      tenureMonths: blank(f.tenureMonths) ? Number(f.tenureMonths) : null,
      startOn: f.startOn,
      dueOn: blank(f.dueOn) ?? null,
      auctionOn: f.kind === "gold_loan" ? (blank(f.auctionOn) ?? null) : null,
      pledgedAssetId: blank(f.pledgedAssetId) ?? null,
      status: f.status,
    });
    if (!parsed.success) throw new InvalidInput(zodFields(parsed.error));
    const d = parsed.data;
    const input = {
      kind: d.kind,
      name: d.name,
      lender: d.lender ?? null,
      principalMinor: d.principal,
      outstandingMinor: d.outstanding,
      interestRateBps: d.interestRateBps ?? null,
      emiMinor: d.emi ?? null,
      tenureMonths: d.tenureMonths ?? null,
      startOn: d.startOn,
      dueOn: d.dueOn ?? null,
      auctionOn: d.auctionOn ?? null,
      pledgedAssetId: d.pledgedAssetId ?? null,
    };
    const rec = id
      ? await updateDebt(client, uuid.parse(id), { ...input, status: d.status })
      : await createDebt(client, input);
    refresh(rec.id);
    return { id: rec.id };
  });
}

export interface PaymentData {
  debtId: string;
  walletId: string;
  amount: string;
  principal: string;
  interest: string;
  occurredOn: string;
  note: string;
}

export async function recordPaymentAction(p: PaymentData): Promise<ActionResult<null>> {
  return runAction(async ({ client, currency }) => {
    const fields: Record<string, string> = {};
    const money = (key: string, value: string, positive: boolean) => {
      try {
        const m = toMinor(value.trim(), currency);
        if (positive && m <= 0n) fields[key] = "validation.amount.positive";
        return m;
      } catch {
        fields[key] = value.trim() ? "validation.amount.invalid" : "validation.amount.required";
        return 0n;
      }
    };
    const amount = money("amount", p.amount, true);
    const principal = money("principal", p.principal, false);
    const interest = money("interest", p.interest, false);
    if (!z.iso.date().safeParse(p.occurredOn).success)
      fields.occurredOn = "validation.date.invalid";
    if (!uuid.safeParse(p.walletId).success) fields.walletId = "validation.id.invalid";
    if (p.note.length > 200) fields.note = "validation.note.tooLong";
    if (!fields.principal && !fields.interest && !fields.amount && principal + interest !== amount)
      fields.principal = "validation.debtPayment.splitMismatch";
    if (Object.keys(fields).length > 0) throw new InvalidInput(fields);
    await recordDebtPayment(client, {
      debtId: uuid.parse(p.debtId),
      walletId: p.walletId,
      amountMinor: amount,
      principalMinor: principal,
      interestMinor: interest,
      occurredOn: p.occurredOn,
      note: p.note.trim() || undefined,
    });
    refresh(p.debtId);
    revalidatePath("/transactions");
    return null;
  });
}
