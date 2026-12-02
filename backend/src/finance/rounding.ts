/**
 * Rounding policy for all finance math: **round to the nearest minor unit, half away from zero**
 * (what Indian banks do for EMI and interest). All arithmetic is exact bigint rational math with a
 * single rounding at the end of each quantity, never float.
 */
export function roundDiv(n: bigint, d: bigint): bigint {
  if (d === 0n) throw new RangeError("Division by zero");
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const q = (2n * abs + d) / (2n * d);
  return neg ? -q : q;
}

/** Monthly rate = bps / 10_000 / 12 = bps / MONTHLY_DENOM. */
export const MONTHLY_DENOM = 120_000n;

export function assertBps(bps: number): bigint {
  if (!Number.isInteger(bps) || bps < 0)
    throw new RangeError("Rate (bps) must be a non-negative integer");
  return BigInt(bps);
}
