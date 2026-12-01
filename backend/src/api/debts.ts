import type { DebtKind, DebtStatus, HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";
import { fromDb, toDb } from "./money";

export interface DebtRecord {
  id: string;
  kind: DebtKind;
  name: string;
  lender: string | null;
  principalMinor: bigint;
  /** Maintained by the database from payment splits. */
  outstandingMinor: bigint;
  interestRateBps: number | null;
  emiMinor: bigint | null;
  tenureMonths: number | null;
  startOn: string;
  dueOn: string | null;
  auctionOn: string | null;
  pledgedAssetId: string | null;
  status: DebtStatus;
}

const DEBT_COLUMNS =
  "id, kind, name, lender, principal_minor, outstanding_minor, interest_rate_bps, emi_minor, tenure_months, start_on, due_on, auction_on, pledged_asset_id, status";

interface RawDebt {
  id: string;
  kind: DebtKind;
  name: string;
  lender: string | null;
  principal_minor: number;
  outstanding_minor: number;
  interest_rate_bps: number | null;
  emi_minor: number | null;
  tenure_months: number | null;
  start_on: string;
  due_on: string | null;
  auction_on: string | null;
  pledged_asset_id: string | null;
  status: DebtStatus;
}

function mapDebt(d: RawDebt): DebtRecord {
  return {
    id: d.id,
    kind: d.kind,
    name: d.name,
    lender: d.lender,
    principalMinor: fromDb(d.principal_minor),
    outstandingMinor: fromDb(d.outstanding_minor),
    interestRateBps: d.interest_rate_bps,
    emiMinor: fromDb(d.emi_minor),
    tenureMonths: d.tenure_months,
    startOn: d.start_on,
    dueOn: d.due_on,
    auctionOn: d.auction_on,
    pledgedAssetId: d.pledged_asset_id,
    status: d.status,
  };
}

export async function listDebts(
  client: HomeMoneyClient,
  opts: { status?: DebtStatus } = {},
): Promise<DebtRecord[]> {
  let q = client.from("debts").select(DEBT_COLUMNS);
  if (opts.status) q = q.eq("status", opts.status);
  return unwrap(await q.order("start_on").order("name")).map(mapDebt);
}

export async function getDebt(client: HomeMoneyClient, id: string): Promise<DebtRecord> {
  return mapDebt(unwrap(await client.from("debts").select(DEBT_COLUMNS).eq("id", id).single()));
}

export interface DebtInput {
  kind: DebtKind;
  name: string;
  lender?: string | null;
  principalMinor: bigint;
  /** Omit for "same as principal" (a new loan). */
  outstandingMinor?: bigint;
  interestRateBps?: number | null;
  emiMinor?: bigint | null;
  tenureMonths?: number | null;
  startOn?: string;
  dueOn?: string | null;
  auctionOn?: string | null;
  pledgedAssetId?: string | null;
}

export async function createDebt(client: HomeMoneyClient, input: DebtInput): Promise<DebtRecord> {
  return mapDebt(
    unwrap(
      await client
        .from("debts")
        .insert({
          kind: input.kind,
          name: input.name,
          lender: input.lender ?? null,
          principal_minor: toDb(input.principalMinor),
          outstanding_minor: toDb(input.outstandingMinor),
          interest_rate_bps: input.interestRateBps ?? null,
          emi_minor: toDb(input.emiMinor ?? null),
          tenure_months: input.tenureMonths ?? null,
          start_on: input.startOn,
          due_on: input.dueOn ?? null,
          auction_on: input.auctionOn ?? null,
          pledged_asset_id: input.pledgedAssetId ?? null,
        })
        .select(DEBT_COLUMNS)
        .single(),
    ),
  );
}

export type DebtPatch = Partial<DebtInput> & { status?: DebtStatus };

/** Editing `outstandingMinor` is a manual adjustment; payments keep adjusting it afterwards. */
export async function updateDebt(
  client: HomeMoneyClient,
  id: string,
  patch: DebtPatch,
): Promise<DebtRecord> {
  return mapDebt(
    unwrap(
      await client
        .from("debts")
        .update({
          kind: patch.kind,
          name: patch.name,
          lender: patch.lender,
          principal_minor: toDb(patch.principalMinor),
          outstanding_minor: toDb(patch.outstandingMinor),
          interest_rate_bps: patch.interestRateBps,
          emi_minor: toDb(patch.emiMinor),
          tenure_months: patch.tenureMonths,
          start_on: patch.startOn,
          due_on: patch.dueOn,
          auction_on: patch.auctionOn,
          pledged_asset_id: patch.pledgedAssetId,
          status: patch.status,
        })
        .eq("id", id)
        .select(DEBT_COLUMNS)
        .single(),
    ),
  );
}

export interface DebtPaymentInput {
  debtId: string;
  walletId: string;
  /** principal + interest must equal this (ApiError "invalid_split" otherwise). */
  amountMinor: bigint;
  principalMinor: bigint;
  interestMinor: bigint;
  /** Defaults to today in the household timezone. */
  occurredOn?: string;
  note?: string;
  /** Client uuid of the payment transaction: a replay with the same id changes nothing. */
  transactionId?: string;
}

/** Records the expense with its split; outstanding drops by the principal. Returns the transaction id. */
export async function recordDebtPayment(
  client: HomeMoneyClient,
  input: DebtPaymentInput,
): Promise<string> {
  return unwrap(
    await client.rpc("record_debt_payment", {
      p_debt_id: input.debtId,
      p_amount_minor: toDb(input.amountMinor),
      p_principal_minor: toDb(input.principalMinor),
      p_interest_minor: toDb(input.interestMinor),
      p_wallet_id: input.walletId,
      p_occurred_on: input.occurredOn,
      p_note: input.note,
      p_transaction_id: input.transactionId,
    }),
  );
}

export interface DebtPayment {
  transactionId: string;
  occurredOn: string;
  amountMinor: bigint;
  principalMinor: bigint;
  interestMinor: bigint;
  note: string | null;
  walletId: string;
  billId: string | null;
}

interface Split {
  principal_minor: number;
  interest_minor: number;
}

interface RawPayment {
  id: string;
  occurred_on: string;
  amount_minor: number;
  note: string | null;
  wallet_id: string;
  bill_id: string | null;
  // PostgREST returns the 1:1 embed as an object (or a one-element array on older versions)
  split: Split | Split[] | null;
}

/** Payment history of one debt, newest first (soft-deleted payments excluded). */
export async function listDebtPayments(
  client: HomeMoneyClient,
  debtId: string,
  limit = 100,
): Promise<DebtPayment[]> {
  const rows = unwrap(
    await client
      .from("transactions")
      .select(
        "id, occurred_on, amount_minor, note, wallet_id, bill_id, split:debt_payment_splits(principal_minor, interest_minor)",
      )
      .eq("debt_id", debtId)
      .is("deleted_at", null)
      .order("occurred_on", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit),
  ) as unknown as RawPayment[];
  return rows.map((r) => {
    const split = Array.isArray(r.split) ? r.split[0] : r.split;
    return {
      transactionId: r.id,
      occurredOn: r.occurred_on,
      amountMinor: fromDb(r.amount_minor),
      principalMinor: fromDb(split?.principal_minor ?? 0),
      interestMinor: fromDb(split?.interest_minor ?? 0),
      note: r.note,
      walletId: r.wallet_id,
      billId: r.bill_id,
    };
  });
}

export interface DebtProgress {
  debtId: string;
  kind: DebtKind;
  name: string;
  lender: string | null;
  status: DebtStatus;
  principalMinor: bigint;
  outstandingMinor: bigint;
  paidMinor: bigint;
  /** 0-100, one decimal. */
  paidPct: number;
  interestRateBps: number | null;
  emiMinor: bigint | null;
  tenureMonths: number | null;
  interestPaidFyMinor: bigint;
  interestPaidTotalMinor: bigint;
  /** Estimate from EMI + rate; null without an EMI or when the EMI does not cover the interest. */
  remainingMonths: number | null;
  estPayoffOn: string | null;
  startOn: string;
  dueOn: string | null;
  auctionOn: string | null;
  /** Days until auction_on (negative = passed). */
  daysToAuction: number | null;
  pledgedAssetId: string | null;
  pledgedAssetName: string | null;
}

/** Every debt with progress figures (closed ones last). */
export async function debtProgress(client: HomeMoneyClient): Promise<DebtProgress[]> {
  return unwrap(await client.rpc("debt_progress")).map((r) => ({
    debtId: r.debt_id,
    kind: r.kind,
    name: r.name,
    lender: r.lender ?? null,
    status: r.status,
    principalMinor: fromDb(r.principal_minor),
    outstandingMinor: fromDb(r.outstanding_minor),
    paidMinor: fromDb(r.paid_minor),
    paidPct: Number(r.paid_pct),
    interestRateBps: r.interest_rate_bps ?? null,
    emiMinor: r.emi_minor === null ? null : fromDb(r.emi_minor),
    tenureMonths: r.tenure_months ?? null,
    interestPaidFyMinor: fromDb(r.interest_paid_fy_minor),
    interestPaidTotalMinor: fromDb(r.interest_paid_total_minor),
    remainingMonths: r.remaining_months ?? null,
    estPayoffOn: r.est_payoff_on ?? null,
    startOn: r.start_on,
    dueOn: r.due_on ?? null,
    auctionOn: r.auction_on ?? null,
    daysToAuction: r.days_to_auction ?? null,
    pledgedAssetId: r.pledged_asset_id ?? null,
    pledgedAssetName: r.pledged_asset_name ?? null,
  }));
}

export interface DebtOutstandingPoint {
  month: string; // first day of month
  debtId: string;
  debtName: string;
  /** As of the end of the month. */
  outstandingMinor: bigint;
}

export async function debtOutstandingSeries(
  client: HomeMoneyClient,
  range: { from: string; to: string },
): Promise<DebtOutstandingPoint[]> {
  return unwrap(
    await client.rpc("debt_outstanding_series", { p_from: range.from, p_to: range.to }),
  ).map((r) => ({
    month: r.month,
    debtId: r.debt_id,
    debtName: r.debt_name,
    outstandingMinor: fromDb(r.outstanding_minor),
  }));
}
