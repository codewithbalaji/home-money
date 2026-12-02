import { fromMinor, toMinor } from "@home-money/backend/money";

/** Principal / interest split of one loan payment. All amounts are major-unit strings, as typed. */
export interface SplitState {
  amount: string;
  principal: string;
  interest: string;
  /** True once the user edited principal or interest by hand. */
  touched: boolean;
}

export interface SplitContext {
  currency: string;
  outstandingMinor: bigint;
  /** Annual rate in basis points; null for interest-free loans. */
  rateBps: number | null;
}

/** One month's interest on the balance: outstanding x rate / 12, rounded half up. */
export function monthlyInterest(outstandingMinor: bigint, rateBps: number | null): bigint {
  if (!rateBps || outstandingMinor <= 0n) return 0n;
  return (outstandingMinor * BigInt(rateBps) + 60_000n) / 120_000n;
}

function parse(value: string, currency: string): bigint | null {
  try {
    return toMinor(value, currency);
  } catch {
    return null;
  }
}

/** Interest on the balance (capped at the amount), the rest principal. */
export function defaultSplit(amountMinor: bigint, ctx: SplitContext) {
  const interest = monthlyInterest(ctx.outstandingMinor, ctx.rateBps);
  const i = interest > amountMinor ? amountMinor : interest;
  return { principalMinor: amountMinor - i, interestMinor: i };
}

export function initialSplit(amountMinor: bigint, ctx: SplitContext): SplitState {
  const d = defaultSplit(amountMinor, ctx);
  return {
    amount: fromMinor(amountMinor, ctx.currency),
    principal: fromMinor(d.principalMinor, ctx.currency),
    interest: fromMinor(d.interestMinor, ctx.currency),
    touched: false,
  };
}

/** The other half of the split so the two always add up to the amount ("" when impossible). */
function complement(amount: string, part: string, currency: string): string {
  const a = parse(amount, currency);
  const p = parse(part, currency);
  if (a === null || p === null || p > a) return "";
  return fromMinor(a - p, currency);
}

export function setAmount(s: SplitState, amount: string, ctx: SplitContext): SplitState {
  const a = parse(amount, ctx.currency);
  if (a === null) return { ...s, amount };
  if (!s.touched) return { ...initialSplit(a, ctx), amount };
  return { ...s, amount, principal: complement(amount, s.interest, ctx.currency) };
}

export function setInterest(s: SplitState, interest: string, ctx: SplitContext): SplitState {
  return {
    ...s,
    interest,
    touched: true,
    principal: complement(s.amount, interest, ctx.currency),
  };
}

export function setPrincipal(s: SplitState, principal: string, ctx: SplitContext): SplitState {
  return {
    ...s,
    principal,
    touched: true,
    interest: complement(s.amount, principal, ctx.currency),
  };
}

/** True when principal + interest do not equal the amount (or any of them is not a number). */
export function splitMismatch(s: SplitState, currency: string): boolean {
  const a = parse(s.amount, currency);
  const p = parse(s.principal, currency);
  const i = parse(s.interest, currency);
  return a === null || p === null || i === null || p + i !== a;
}
