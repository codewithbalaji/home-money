import type { BalanceCheckResult } from "@home-money/backend/api";

export type GapKind = "unlogged" | "extra" | "match";

/** gap = expected - actual: positive = money missing (unlogged spend), negative = extra money. */
export function gapKind(gapMinor: bigint): GapKind {
  return gapMinor > 0n ? "unlogged" : gapMinor < 0n ? "extra" : "match";
}

export const gapMagnitude = (gapMinor: bigint): bigint => (gapMinor < 0n ? -gapMinor : gapMinor);

/** Only a positive gap can be booked (as "Unlogged spend"). */
export const canBook = (r: Pick<BalanceCheckResult, "gapMinor">): boolean => r.gapMinor > 0n;
