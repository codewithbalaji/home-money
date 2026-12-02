/** SIP, gold and cash-planning helpers. Money: bigint minor units. */
import { assertBps, MONTHLY_DENOM, roundDiv } from "./rounding";

/**
 * SIP future value, **annuity-due** (installment at the start of each month):
 * FV = P * ((1+i)^n - 1) / i * (1+i), i = annualReturnBps / 120000.
 * Exact bigint, rounded once. Zero return: P * n. Also returns invested total.
 */
export function sipFutureValue(
  monthlyMinor: bigint,
  annualReturnBps: number,
  months: number,
): bigint {
  const bps = assertBps(annualReturnBps);
  if (!Number.isInteger(months) || months < 0) throw new RangeError("months must be >= 0");
  if (monthlyMinor < 0n) throw new RangeError("amount must be >= 0");
  const n = BigInt(months);
  if (bps === 0n || months === 0) return monthlyMinor * n;
  const a = (MONTHLY_DENOM + bps) ** n;
  const b = MONTHLY_DENOM ** n;
  return roundDiv(monthlyMinor * (a - b) * (MONTHLY_DENOM + bps), b * bps);
}

/* ---------------------------------- gold ---------------------------------- */

export type GoldUnit = "gram" | "sovereign" | "tola";
export type GoldPurity = 22 | 24;

/**
 * Grams are exchanged as a decimal string/number with at most 3 decimals (matches
 * `numeric(8,3)`), held internally as integer milligrams. Unit sizes in 1e-4 g:
 * gram 10000, sovereign 8 g = 80000, tola 11.6638 g = 116638. Converted quantities are returned as
 * 3-decimal strings, rounded half away from zero.
 */
const UNIT_E4: Record<GoldUnit, bigint> = { gram: 10_000n, sovereign: 80_000n, tola: 116_638n };

/** Parse "12.5" / 12.5 into milligrams. Throws on negatives or more than 3 decimals. */
export function parseGrams(input: string | number): bigint {
  const text = typeof input === "number" ? String(input) : input.trim();
  const m = /^(\d+)(?:\.(\d{1,3}))?$/.exec(text);
  if (!m) throw new RangeError(`Invalid grams: ${JSON.stringify(input)}`);
  return BigInt((m[1] as string) + (m[2] ?? "").padEnd(3, "0"));
}

/** Milligrams -> "12.500". */
export function formatGrams(milligrams: bigint): string {
  const s = milligrams.toString().padStart(4, "0");
  return `${s.slice(0, -3)}.${s.slice(-3)}`;
}

/** Quantity in `unit` (string/number, 3 decimals max) -> grams string with 3 decimals. */
export function unitToGrams(qty: string | number, unit: GoldUnit): string {
  return formatGrams(roundDiv(parseGrams(qty) * UNIT_E4[unit], 10_000n));
}

/** Grams -> quantity in `unit`, 3-decimal string. */
export function gramsToUnit(grams: string | number, unit: GoldUnit): string {
  return formatGrams(roundDiv(parseGrams(grams) * 10_000n, UNIT_E4[unit]));
}

/**
 * Gold value in minor units = grams x rate per gram, rounded once. `ratePerGramMinor` is the rate
 * **for that purity** (household_settings has separate 22k / 24k rates); see `goldRateFor`.
 */
export function goldValue(
  grams: string | number,
  purity: GoldPurity,
  ratePerGramMinor: bigint,
): bigint {
  if (purity !== 22 && purity !== 24) throw new RangeError("purity must be 22 or 24");
  if (ratePerGramMinor < 0n) throw new RangeError("rate must be >= 0");
  return roundDiv(parseGrams(grams) * ratePerGramMinor, 1000n);
}

/** Rate per gram for `purity` from settings, deriving the missing one by 22/24. Null if neither set. */
export function goldRateFor(
  purity: GoldPurity,
  rates: { rate22k?: bigint | null; rate24k?: bigint | null },
): bigint | null {
  const r22 = rates.rate22k ?? null;
  const r24 = rates.rate24k ?? null;
  if (purity === 22) return r22 ?? (r24 === null ? null : roundDiv(r24 * 22n, 24n));
  return r24 ?? (r22 === null ? null : roundDiv(r22 * 24n, 22n));
}

/* ------------------------------ cash planning ------------------------------ */

export interface SafeToInvestInput {
  monthlyIncome: bigint;
  fixedCosts: bigint;
  debtPlan: bigint;
  emergencyTopUp: bigint;
}
export interface SafeToInvest {
  /** Never negative. */
  amount: bigint;
  /** income - all commitments; negative means a shortfall. */
  surplus: bigint;
  shortfall: bigint;
  breakdown: SafeToInvestInput;
}

/** What is left to invest after fixed costs, debt payments and an emergency-fund top-up. */
export function safeToInvest(input: SafeToInvestInput): SafeToInvest {
  const surplus = input.monthlyIncome - input.fixedCosts - input.debtPlan - input.emergencyTopUp;
  return {
    amount: surplus > 0n ? surplus : 0n,
    surplus,
    shortfall: surplus < 0n ? -surplus : 0n,
    breakdown: { ...input },
  };
}

export interface IncomeStats {
  count: number;
  total: bigint;
  average: bigint;
  min: bigint;
  max: bigint;
}

/** Average/min/max of monthly amounts (irregular income). Empty input -> zeros. */
export function incomeStats(monthlyAmounts: readonly bigint[]): IncomeStats {
  if (monthlyAmounts.length === 0) return { count: 0, total: 0n, average: 0n, min: 0n, max: 0n };
  let total = 0n;
  let min = monthlyAmounts[0] as bigint;
  let max = min;
  for (const a of monthlyAmounts) {
    total += a;
    if (a < min) min = a;
    if (a > max) max = a;
  }
  return {
    count: monthlyAmounts.length,
    total,
    average: roundDiv(total, BigInt(monthlyAmounts.length)),
    min,
    max,
  };
}
