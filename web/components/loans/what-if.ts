import type { IsoDate } from "@home-money/backend/dates";
import { amortize, interestSaved } from "@home-money/backend/finance";

export interface Plan {
  payoffOn: IsoDate | null;
  months: number;
  totalInterest: bigint;
}

export interface WhatIfResult {
  /** The loan as it is (current EMI), or null if it never pays off / has no EMI. */
  base: Plan | null;
  /** With the extra monthly payment added; null if it still never pays off. */
  withExtra: Plan | null;
  monthsSaved: number | null;
  interestSavedMinor: bigint | null;
}

export interface WhatIfInput {
  outstandingMinor: bigint;
  rateBps: number | null;
  emiMinor: bigint | null;
  extraMinor: bigint;
  /** First installment falls one month after this date. */
  today: IsoDate;
}

function plan(a: ReturnType<typeof amortize>): Plan | null {
  return a.neverPaysOff
    ? null
    : { payoffOn: a.payoffDate, months: a.months, totalInterest: a.totalInterest };
}

/** Payoff date, months and interest with and without an extra monthly payment. */
export function whatIf(i: WhatIfInput): WhatIfResult {
  const common = {
    principal: i.outstandingMinor,
    rateBps: i.rateBps ?? 0,
    emi: i.emiMinor ?? 0n,
    startOn: i.today,
  };
  const base = amortize(common);
  const withExtra = amortize({ ...common, extraMonthly: i.extraMinor });
  const saved = interestSaved(base, withExtra);
  return {
    base: plan(base),
    withExtra: plan(withExtra),
    monthsSaved: saved?.monthsSaved ?? null,
    interestSavedMinor: saved?.interestSaved ?? null,
  };
}
