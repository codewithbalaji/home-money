/** Pure calculator wrappers for /plan. Strings in (what the user typed), bigint minor units out. */
import {
  type Amortization,
  amortize,
  type InterestSaved,
  interestSaved,
  type NeverPaysOff,
  type RefinanceResult,
  refinanceCompare,
  type SafeToInvest,
  safeToInvest,
  sipFutureValue,
} from "@home-money/backend/finance";
import { toMinor } from "@home-money/backend/money";

/** Typed amount -> minor units; null for blank or invalid input. */
export function parseMinor(text: string, currency: string): bigint | null {
  if (!text.trim()) return null;
  try {
    return toMinor(text.replace(/,/g, "").trim(), currency);
  } catch {
    return null;
  }
}

/** "11.5" -> 1150 basis points; null when not a percentage between 0 and 100. */
export function parsePercentBps(text: string): number | null {
  const t = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const bps = Math.round(Number(t) * 100);
  return bps <= 10_000 ? bps : null;
}

export function parseWholeNumber(text: string, max: number): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= max ? n : null;
}

export interface DebtPayoffInput {
  outstanding: bigint;
  rateBps: number;
  emi: bigint;
  extraMonthly: bigint;
  /** Month 0 for the schedule: the date of the last payment/today. */
  startOn: string;
}
export interface DebtPayoffResult {
  base: Amortization | NeverPaysOff;
  withExtra: Amortization | NeverPaysOff;
  saved: InterestSaved | null;
}

export function debtPayoff(i: DebtPayoffInput): DebtPayoffResult {
  const common = {
    principal: i.outstanding,
    rateBps: i.rateBps,
    emi: i.emi,
    startOn: i.startOn,
  };
  const base = amortize(common);
  const withExtra = amortize({ ...common, extraMonthly: i.extraMonthly });
  return { base, withExtra, saved: interestSaved(base, withExtra) };
}

export function refinance(i: {
  outstanding: bigint;
  oldRateBps: number;
  newRateBps: number;
  months: number;
  feeMinor: bigint;
}): RefinanceResult {
  return refinanceCompare({
    outstanding: i.outstanding,
    oldRateBps: i.oldRateBps,
    newRateBps: i.newRateBps,
    oldMonthsLeft: i.months,
    newMonths: i.months,
    feeMinor: i.feeMinor,
  });
}

export interface SipResult {
  futureValue: bigint;
  invested: bigint;
  gains: bigint;
}

export function sip(i: { monthly: bigint; returnBps: number; years: number }): SipResult {
  const months = i.years * 12;
  const futureValue = sipFutureValue(i.monthly, i.returnBps, months);
  const invested = i.monthly * BigInt(months);
  return { futureValue, invested, gains: futureValue - invested };
}

export function safeToInvestAmount(i: {
  income: bigint;
  fixedCosts: bigint;
  debtPlan: bigint;
  emergencyTopUp: bigint;
}): SafeToInvest {
  return safeToInvest({
    monthlyIncome: i.income,
    fixedCosts: i.fixedCosts,
    debtPlan: i.debtPlan,
    emergencyTopUp: i.emergencyTopUp,
  });
}
