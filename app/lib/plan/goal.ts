import { daysUntil, type IsoDate } from "@home-money/backend/dates";

/** Whole months left until `targetOn` (at least 1 while the date is in the future); null if past/none. */
export function monthsLeft(targetOn: IsoDate | null, today: IsoDate): number | null {
  if (!targetOn) return null;
  const days = daysUntil(targetOn, today);
  if (days <= 0) return null;
  return Math.max(1, Math.round(days / 30.4375));
}

/** remaining / months left, rounded up so the target is actually reached. */
export function monthlyNeeded(
  remainingMinor: bigint,
  targetOn: IsoDate | null,
  today: IsoDate,
): bigint | null {
  const months = monthsLeft(targetOn, today);
  if (months === null || remainingMinor <= 0n) return null;
  const n = BigInt(months);
  return (remainingMinor + n - 1n) / n;
}
