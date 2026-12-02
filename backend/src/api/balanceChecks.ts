import type { BalanceCheckResolution, HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";
import { fromDb, toDb } from "./money";
import type { ReportFilter } from "./reports";

export interface BalanceCheckResult {
  checkId: string;
  /** wallet_balances(checkedOn) at save time. */
  expectedMinor: bigint;
  actualMinor: bigint;
  /** expected - actual. Positive = money missing (unlogged spend); negative = extra money. */
  gapMinor: bigint;
}

export async function recordBalanceCheck(
  client: HomeMoneyClient,
  input: { walletId: string; checkedOn: string; actualMinor: bigint },
): Promise<BalanceCheckResult> {
  const [r] = unwrap(
    await client.rpc("record_balance_check", {
      p_wallet_id: input.walletId,
      p_checked_on: input.checkedOn,
      p_actual_minor: toDb(input.actualMinor),
    }),
  );
  if (!r) throw new Error("record_balance_check returned no row");
  return {
    checkId: r.check_id,
    expectedMinor: fromDb(r.expected_minor),
    actualMinor: fromDb(r.actual_minor),
    gapMinor: fromDb(r.gap_minor),
  };
}

/** Books a positive gap as an "Unlogged spend" expense dated at the check. Returns the transaction id. */
export async function adjustBalanceCheck(
  client: HomeMoneyClient,
  checkId: string,
): Promise<string> {
  return unwrap(await client.rpc("adjust_balance_check", { p_check_id: checkId }));
}

export interface BalanceCheckGap {
  checkId: string;
  walletId: string;
  walletName: string;
  memberId: string | null;
  checkedOn: string;
  expectedMinor: bigint;
  actualMinor: bigint;
  gapMinor: bigint;
  resolution: BalanceCheckResolution;
  adjustmentTransactionId: string | null;
}

/** Checks in the range, newest first (bounds apply to `checkedOn`; member = wallet owner). */
export async function balanceCheckGaps(
  client: HomeMoneyClient,
  f: ReportFilter,
): Promise<BalanceCheckGap[]> {
  return unwrap(
    await client.rpc("balance_check_gaps", {
      p_from: f.from,
      p_to: f.to,
      p_wallet_ids: f.walletIds?.length ? f.walletIds : undefined,
      p_member_ids: f.memberIds?.length ? f.memberIds : undefined,
    }),
  ).map((r) => ({
    checkId: r.check_id,
    walletId: r.wallet_id,
    walletName: r.wallet_name,
    memberId: r.member_id ?? null,
    checkedOn: r.checked_on,
    expectedMinor: fromDb(r.expected_minor),
    actualMinor: fromDb(r.actual_minor),
    gapMinor: fromDb(r.gap_minor),
    resolution: r.resolution,
    adjustmentTransactionId: r.adjustment_transaction_id ?? null,
  }));
}
