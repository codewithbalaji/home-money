import { roundDiv } from "@home-money/backend/finance";
import { fromMinor, toMinor } from "@home-money/backend/money";
import { makeDebtPaymentSchema } from "@home-money/backend/schemas";

/** Parse a typed amount; null when empty or invalid. Decimals (paise) are kept. */
export function parseAmount(text: string, currency: string): bigint | null {
  const s = text.trim().replace(/,/g, "");
  if (!s) return null;
  try {
    return toMinor(s, currency);
  } catch {
    return null;
  }
}

/** The database rule: interest = outstanding x annual rate / 12, never more than the payment. */
export function defaultInterest(
  outstandingMinor: bigint,
  rateBps: number | null,
  amountMinor: bigint,
): bigint {
  if (!rateBps || outstandingMinor <= 0n) return 0n;
  const i = roundDiv(outstandingMinor * BigInt(rateBps), 120_000n);
  return i > amountMinor ? amountMinor : i;
}

export type SplitEdit = "none" | "interest" | "principal";

export interface SplitInput {
  amountText: string;
  interestText: string;
  principalText: string;
  /** Which of the two the user typed last; the other is derived so the pair always sums. */
  edited: SplitEdit;
}

export interface SplitResult {
  amount: bigint | null;
  principal: bigint | null;
  interest: bigint | null;
  error: "amount" | "negative" | "mismatch" | null;
}

export function computeSplit(
  s: SplitInput,
  ctx: { currency: string; outstandingMinor: bigint; rateBps: number | null },
): SplitResult {
  const amount = parseAmount(s.amountText, ctx.currency);
  if (amount === null || amount <= 0n) {
    return { amount, principal: null, interest: null, error: "amount" };
  }
  let interest: bigint;
  let principal: bigint;
  if (s.edited === "interest") {
    const i = parseAmount(s.interestText, ctx.currency);
    interest = i ?? 0n;
    principal = amount - interest;
  } else if (s.edited === "principal") {
    const p = parseAmount(s.principalText, ctx.currency);
    principal = p ?? 0n;
    interest = amount - principal;
  } else {
    interest = defaultInterest(ctx.outstandingMinor, ctx.rateBps, amount);
    principal = amount - interest;
  }
  const error = principal < 0n || interest < 0n ? "negative" : null;
  if (!error) {
    const ok = makeDebtPaymentSchema(ctx.currency).safeParse({
      debtId: "00000000-0000-0000-0000-000000000000",
      walletId: "00000000-0000-0000-0000-000000000000",
      occurredOn: "2000-01-01",
      amount: fromMinor(amount, ctx.currency),
      principal: fromMinor(principal, ctx.currency),
      interest: fromMinor(interest, ctx.currency),
    });
    if (!ok.success) return { amount, principal, interest, error: "mismatch" };
  }
  return { amount, principal, interest, error };
}
