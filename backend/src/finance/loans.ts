/**
 * Loan math. Money: bigint minor units. Rates: integer basis points per year (1100 = 11.00%).
 * Monthly rate r = bps / 120_000. Rounding: nearest minor unit, half away from zero.
 */
import { addMonths, type IsoDate } from "../dates/dates";
import { assertBps, MONTHLY_DENOM, roundDiv } from "./rounding";

const MAX_MONTHS = 1200; // 100 years: safety cap for schedule loops

/**
 * Reducing-balance EMI: P*r*(1+r)^n / ((1+r)^n - 1), computed exactly with bigint
 * (r = bps/120000), rounded once. Zero rate: P/n. n = 0 is invalid.
 */
export function emi(principalMinor: bigint, rateBpsPerYear: number, months: number): bigint {
  const bps = assertBps(rateBpsPerYear);
  if (!Number.isInteger(months) || months < 1) throw new RangeError("months must be >= 1");
  if (principalMinor < 0n) throw new RangeError("principal must be >= 0");
  const n = BigInt(months);
  if (bps === 0n) return roundDiv(principalMinor, n);
  const a = (MONTHLY_DENOM + bps) ** n;
  const b = MONTHLY_DENOM ** n;
  return roundDiv(principalMinor * bps * a, MONTHLY_DENOM * (a - b));
}

export interface ScheduleRow {
  /** 1-based installment number. */
  month: number;
  /** Payment date: `startOn` + month months. */
  date: IsoDate;
  interest: bigint;
  principal: bigint;
  /** interest + principal (the last row may be smaller than the EMI). */
  payment: bigint;
  /** Balance after this payment. */
  balance: bigint;
}

export interface AmortizeInput {
  principal: bigint;
  rateBps: number;
  emi: bigint;
  /** Added to every installment (prepayment). Default 0. */
  extraMonthly?: bigint;
  /** Loan start; installment k falls on addMonths(startOn, k). */
  startOn: IsoDate;
}

export interface Amortization {
  neverPaysOff: false;
  schedule: ScheduleRow[];
  months: number;
  totalInterest: bigint;
  totalPaid: bigint;
  payoffDate: IsoDate | null;
}
export interface NeverPaysOff {
  neverPaysOff: true;
}

/**
 * Month-by-month schedule. Interest each month = round(balance * bps / 120000). The final payment
 * is trimmed to clear the balance exactly (a rounding residual of <= 1% of an EMI is folded into it). If the payment does not exceed the first month's
 * interest the loan never amortizes: returns `{ neverPaysOff: true }`.
 */
export function amortize(input: AmortizeInput): Amortization | NeverPaysOff {
  const bps = assertBps(input.rateBps);
  const extra = input.extraMonthly ?? 0n;
  if (extra < 0n || input.emi < 0n || input.principal < 0n) {
    throw new RangeError("amounts must be >= 0");
  }
  const pay = input.emi + extra;
  let balance = input.principal;
  const schedule: ScheduleRow[] = [];
  if (balance === 0n) {
    return {
      neverPaysOff: false,
      schedule,
      months: 0,
      totalInterest: 0n,
      totalPaid: 0n,
      payoffDate: null,
    };
  }
  if (pay <= roundDiv(balance * bps, MONTHLY_DENOM) || pay === 0n) return { neverPaysOff: true };
  let totalInterest = 0n;
  let totalPaid = 0n;
  while (balance > 0n) {
    const month = schedule.length + 1;
    if (month > MAX_MONTHS) return { neverPaysOff: true };
    const interest = roundDiv(balance * bps, MONTHLY_DENOM);
    if (pay <= interest) return { neverPaysOff: true };
    // Clear the loan when this installment covers it, or when only a rounding residual (<= 1% of
    // an installment, from the EMI being rounded) would remain: banks fold it into the last EMI.
    const residual = balance + interest - pay;
    const payment = residual <= pay / 100n ? balance + interest : pay;
    const principal = payment - interest;
    balance -= principal;
    totalInterest += interest;
    totalPaid += payment;
    schedule.push({
      month,
      date: addMonths(input.startOn, month),
      interest,
      principal,
      payment,
      balance,
    });
  }
  const last = schedule[schedule.length - 1] as ScheduleRow;
  return {
    neverPaysOff: false,
    schedule,
    months: schedule.length,
    totalInterest,
    totalPaid,
    payoffDate: last.date,
  };
}

/** Date of the final installment, or null when the loan never pays off (or is already clear). */
export function payoffDate(input: AmortizeInput): IsoDate | null {
  const a = amortize(input);
  return a.neverPaysOff ? null : a.payoffDate;
}

export interface InterestSaved {
  interestSaved: bigint;
  monthsSaved: number;
}

/** What an extra monthly payment saves versus the base plan. Null if either never pays off. */
export function interestSaved(
  base: Amortization | NeverPaysOff,
  withExtra: Amortization | NeverPaysOff,
): InterestSaved | null {
  if (base.neverPaysOff || withExtra.neverPaysOff) return null;
  return {
    interestSaved: base.totalInterest - withExtra.totalInterest,
    monthsSaved: base.months - withExtra.months,
  };
}

export interface RefinanceInput {
  /** Outstanding principal today. */
  outstanding: bigint;
  oldRateBps: number;
  newRateBps: number;
  /** Remaining months on the current loan. */
  oldMonthsLeft: number;
  /** Tenure of the new loan. Defaults to oldMonthsLeft. */
  newMonths?: number;
  /** One-off processing/foreclosure fees for switching. Default 0. */
  feeMinor?: bigint;
}

export interface RefinanceResult {
  oldEmi: bigint;
  newEmi: bigint;
  /** oldEmi - newEmi (positive = cheaper monthly). */
  emiDifference: bigint;
  oldTotalInterest: bigint;
  newTotalInterest: bigint;
  /** old - new interest, before fee. */
  interestDifference: bigint;
  feeMinor: bigint;
  /** interestDifference - fee (positive = switching wins). */
  netSaving: bigint;
  /** Months of EMI saving needed to recoup the fee; null if EMI does not drop. */
  breakEvenMonths: number | null;
}

/** Total interest of a level-EMI loan from the exact EMI (sum of schedule interest). */
function totalInterestFor(outstanding: bigint, bps: number, e: bigint): bigint {
  const a = amortize({ principal: outstanding, rateBps: bps, emi: e, startOn: "2000-01-01" });
  return a.neverPaysOff ? 0n : a.totalInterest;
}

export function refinanceCompare(input: RefinanceInput): RefinanceResult {
  const newMonths = input.newMonths ?? input.oldMonthsLeft;
  const fee = input.feeMinor ?? 0n;
  const oldEmi = emi(input.outstanding, input.oldRateBps, input.oldMonthsLeft);
  const newEmi = emi(input.outstanding, input.newRateBps, newMonths);
  const oldTotalInterest = totalInterestFor(input.outstanding, input.oldRateBps, oldEmi);
  const newTotalInterest = totalInterestFor(input.outstanding, input.newRateBps, newEmi);
  const interestDifference = oldTotalInterest - newTotalInterest;
  const emiDifference = oldEmi - newEmi;
  let breakEvenMonths: number | null = null;
  if (emiDifference > 0n) {
    breakEvenMonths = fee === 0n ? 0 : Number((fee + emiDifference - 1n) / emiDifference);
  }
  return {
    oldEmi,
    newEmi,
    emiDifference,
    oldTotalInterest,
    newTotalInterest,
    interestDifference,
    feeMinor: fee,
    netSaving: interestDifference - fee,
    breakEvenMonths,
  };
}
