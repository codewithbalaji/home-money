import type { BillFrequency, HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";
import { fromDb, toDb } from "./money";

export interface BillRecord {
  id: string;
  name: string;
  categoryId: string;
  amountMinor: bigint;
  isAmountVariable: boolean;
  frequency: BillFrequency;
  /** 1-31; clamped to the month's last day when scheduling. */
  dueDay: number;
  nextDueOn: string; // YYYY-MM-DD
  defaultWalletId: string | null;
  debtId: string | null;
  remindDaysBefore: number;
  isActive: boolean;
}

const BILL_COLUMNS =
  "id, name, category_id, amount_minor, is_amount_variable, frequency, due_day, next_due_on, default_wallet_id, debt_id, remind_days_before, is_active";

interface RawBill {
  id: string;
  name: string;
  category_id: string;
  amount_minor: number;
  is_amount_variable: boolean;
  frequency: BillFrequency;
  due_day: number;
  next_due_on: string;
  default_wallet_id: string | null;
  debt_id: string | null;
  remind_days_before: number;
  is_active: boolean;
}

function mapBill(b: RawBill): BillRecord {
  return {
    id: b.id,
    name: b.name,
    categoryId: b.category_id,
    amountMinor: fromDb(b.amount_minor),
    isAmountVariable: b.is_amount_variable,
    frequency: b.frequency,
    dueDay: b.due_day,
    nextDueOn: b.next_due_on,
    defaultWalletId: b.default_wallet_id,
    debtId: b.debt_id,
    remindDaysBefore: b.remind_days_before,
    isActive: b.is_active,
  };
}

/** Active bills by next due date (soonest first); inactive ones only with `includeInactive`. */
export async function listBills(
  client: HomeMoneyClient,
  opts: { includeInactive?: boolean } = {},
): Promise<BillRecord[]> {
  let q = client.from("bills").select(BILL_COLUMNS);
  if (!opts.includeInactive) q = q.eq("is_active", true);
  return unwrap(await q.order("next_due_on").order("name")).map(mapBill);
}

export interface BillInput {
  name: string;
  categoryId: string;
  amountMinor: bigint;
  isAmountVariable?: boolean;
  frequency: BillFrequency;
  dueDay: number;
  nextDueOn: string;
  defaultWalletId?: string | null;
  /** EMI bills link to their debt: paying them also records the principal/interest split. */
  debtId?: string | null;
  remindDaysBefore?: number;
  isActive?: boolean;
}

export async function createBill(client: HomeMoneyClient, input: BillInput): Promise<BillRecord> {
  return mapBill(
    unwrap(
      await client
        .from("bills")
        .insert({
          name: input.name,
          category_id: input.categoryId,
          amount_minor: toDb(input.amountMinor),
          is_amount_variable: input.isAmountVariable,
          frequency: input.frequency,
          due_day: input.dueDay,
          next_due_on: input.nextDueOn,
          default_wallet_id: input.defaultWalletId ?? null,
          debt_id: input.debtId ?? null,
          remind_days_before: input.remindDaysBefore,
          is_active: input.isActive,
        })
        .select(BILL_COLUMNS)
        .single(),
    ),
  );
}

export type BillPatch = Partial<BillInput>;

export async function updateBill(
  client: HomeMoneyClient,
  id: string,
  patch: BillPatch,
): Promise<BillRecord> {
  return mapBill(
    unwrap(
      await client
        .from("bills")
        .update({
          name: patch.name,
          category_id: patch.categoryId,
          amount_minor: toDb(patch.amountMinor),
          is_amount_variable: patch.isAmountVariable,
          frequency: patch.frequency,
          due_day: patch.dueDay,
          next_due_on: patch.nextDueOn,
          default_wallet_id: patch.defaultWalletId,
          debt_id: patch.debtId,
          remind_days_before: patch.remindDaysBefore,
          is_active: patch.isActive,
        })
        .eq("id", id)
        .select(BILL_COLUMNS)
        .single(),
    ),
  );
}

/** Past payments keep their data (their bill link is cleared). Prefer `isActive: false`. */
export async function deleteBill(client: HomeMoneyClient, id: string): Promise<void> {
  unwrap(await client.from("bills").delete().eq("id", id).select("id").single());
}

export interface MarkBillPaidOptions {
  /** Defaults to the bill's expected amount (pass the actual amount for variable bills). */
  amountMinor?: bigint;
  /** Defaults to the bill's default wallet, else my default wallet. */
  walletId?: string;
  /** Defaults to today in the household timezone. */
  occurredOn?: string;
  note?: string;
  /** Debt-linked bills only; default split = interest on the balance, rest principal. */
  principalMinor?: bigint;
  interestMinor?: bigint;
  /**
   * Client-generated uuid for the payment transaction. Makes the call idempotent for offline
   * replays: if it already exists, the current result is returned and nothing changes.
   */
  transactionId?: string;
}

export interface MarkBillPaidResult {
  transactionId: string;
  /** The bill's new due date (unchanged for `once` bills, which become inactive). */
  nextDueOn: string;
  isActive: boolean;
}

/** Creates the expense (+ debt split) and advances the due date. One atomic RPC. */
export async function markBillPaid(
  client: HomeMoneyClient,
  billId: string,
  opts: MarkBillPaidOptions = {},
): Promise<MarkBillPaidResult> {
  const [r] = unwrap(
    await client.rpc("mark_bill_paid", {
      p_bill_id: billId,
      p_amount_minor: toDb(opts.amountMinor),
      p_wallet_id: opts.walletId,
      p_occurred_on: opts.occurredOn,
      p_note: opts.note,
      p_principal_minor: toDb(opts.principalMinor),
      p_interest_minor: toDb(opts.interestMinor),
      p_transaction_id: opts.transactionId,
    }),
  );
  if (!r) throw new Error("mark_bill_paid returned no row");
  return { transactionId: r.transaction_id, nextDueOn: r.next_due_on, isActive: r.is_active };
}

export type UpcomingKind = "bill" | "debt_due" | "auction";

export interface UpcomingItem {
  kind: UpcomingKind;
  /** bill id for bills, debt id for debt dates. */
  itemId: string;
  name: string;
  dueOn: string;
  /** Negative = overdue (bills only). */
  daysLeft: number;
  amountMinor: bigint | null;
  isAmountVariable: boolean;
  remindDaysBefore: number;
  categoryId: string | null;
  walletId: string | null;
  debtId: string | null;
}

/** Bills due within `days` (overdue included) plus debt due / auction dates, soonest first. */
export async function upcomingBills(client: HomeMoneyClient, days = 7): Promise<UpcomingItem[]> {
  return unwrap(await client.rpc("upcoming_bills", { p_days: days })).map((r) => ({
    kind: r.item_kind as UpcomingKind,
    itemId: r.item_id,
    name: r.name,
    dueOn: r.due_on,
    daysLeft: r.days_left,
    amountMinor: r.amount_minor === null ? null : fromDb(r.amount_minor),
    isAmountVariable: r.is_amount_variable,
    remindDaysBefore: r.remind_days_before,
    categoryId: r.category_id,
    walletId: r.wallet_id,
    debtId: r.debt_id,
  }));
}
