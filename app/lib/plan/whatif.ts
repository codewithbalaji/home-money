import type { IsoDate } from "@home-money/backend/dates";
import { amortize, interestSaved } from "@home-money/backend/finance";

export type WhatIf =
  | { kind: "none" }
  | { kind: "never" }
  | {
      kind: "ok";
      payoffOn: IsoDate;
      months: number;
      baseMonths: number;
      monthsSaved: number;
      interestSavedMinor: bigint;
    };

/**
 * Pay `extraMonthly` on top of the EMI from today. Payoff date counts months from `today`
 * (the remaining balance restarts the schedule), so it answers "when will this be closed".
 */
export function whatIf(
  debt: { outstandingMinor: bigint; interestRateBps: number | null; emiMinor: bigint | null },
  extraMonthly: bigint,
  today: IsoDate,
): WhatIf {
  if (!debt.emiMinor || debt.emiMinor <= 0n || debt.outstandingMinor <= 0n) return { kind: "none" };
  const input = {
    principal: debt.outstandingMinor,
    rateBps: debt.interestRateBps ?? 0,
    emi: debt.emiMinor,
    startOn: today,
  };
  const base = amortize(input);
  const plan = amortize({ ...input, extraMonthly });
  if (base.neverPaysOff || plan.neverPaysOff || !plan.payoffDate) return { kind: "never" };
  const saved = interestSaved(base, plan);
  return {
    kind: "ok",
    payoffOn: plan.payoffDate,
    months: plan.months,
    baseMonths: base.months,
    monthsSaved: saved?.monthsSaved ?? 0,
    interestSavedMinor: saved?.interestSaved ?? 0n,
  };
}
