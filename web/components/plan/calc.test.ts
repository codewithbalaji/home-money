import {
  amortize,
  interestSaved,
  refinanceCompare,
  safeToInvest,
  sipFutureValue,
} from "@home-money/backend/finance";
import { describe, expect, it } from "vitest";

import {
  debtPayoff,
  parseMinor,
  parsePercentBps,
  parseWholeNumber,
  refinance,
  safeToInvestAmount,
  sip,
} from "./calc";

describe("input parsing", () => {
  it("parses typed amounts and rejects junk", () => {
    expect(parseMinor("1,250.50", "INR")).toBe(125050n);
    expect(parseMinor("", "INR")).toBeNull();
    expect(parseMinor("abc", "INR")).toBeNull();
    expect(parseMinor("1.234", "INR")).toBeNull();
  });
  it("parses percentages to basis points", () => {
    expect(parsePercentBps("11.5")).toBe(1150);
    expect(parsePercentBps("0")).toBe(0);
    expect(parsePercentBps("120")).toBeNull();
    expect(parsePercentBps("-1")).toBeNull();
  });
  it("parses whole numbers in range", () => {
    expect(parseWholeNumber("12", 600)).toBe(12);
    expect(parseWholeNumber("0", 600)).toBeNull();
    expect(parseWholeNumber("601", 600)).toBeNull();
  });
});

describe("calculators match the shared finance math", () => {
  it("debt payoff: extra monthly shortens the loan and saves interest", () => {
    const input = {
      outstanding: 50_000_000n,
      rateBps: 1050,
      emi: 700_000n,
      extraMonthly: 200_000n,
      startOn: "2026-12-01",
    };
    const r = debtPayoff(input);
    const base = amortize({
      principal: input.outstanding,
      rateBps: 1050,
      emi: 700_000n,
      startOn: "2026-12-01",
    });
    const extra = amortize({
      ...{ principal: input.outstanding, rateBps: 1050, emi: 700_000n, startOn: "2026-12-01" },
      extraMonthly: 200_000n,
    });
    expect(r.saved).toEqual(interestSaved(base, extra));
    expect(r.saved?.interestSaved).toBeGreaterThan(0n);
    expect(r.saved?.monthsSaved).toBeGreaterThan(0);
  });
  it("debt payoff: an EMI below the interest never pays off", () => {
    const r = debtPayoff({
      outstanding: 10_000_000n,
      rateBps: 2400,
      emi: 1_000n,
      extraMonthly: 0n,
      startOn: "2026-12-01",
    });
    expect(r.base.neverPaysOff).toBe(true);
    expect(r.saved).toBeNull();
  });
  it("refinance", () => {
    const i = {
      outstanding: 20_000_000n,
      oldRateBps: 1200,
      newRateBps: 900,
      months: 120,
      feeMinor: 100_000n,
    };
    const r = refinance(i);
    expect(r).toEqual(
      refinanceCompare({
        outstanding: i.outstanding,
        oldRateBps: 1200,
        newRateBps: 900,
        oldMonthsLeft: 120,
        newMonths: 120,
        feeMinor: 100_000n,
      }),
    );
    expect(r.emiDifference).toBeGreaterThan(0n);
    expect(r.breakEvenMonths).toBeGreaterThan(0);
  });
  it("SIP: future value, invested and gains add up", () => {
    const r = sip({ monthly: 500_000n, returnBps: 1200, years: 10 });
    expect(r.futureValue).toBe(sipFutureValue(500_000n, 1200, 120));
    expect(r.invested).toBe(60_000_000n);
    expect(r.gains).toBe(r.futureValue - r.invested);
    expect(sip({ monthly: 100n, returnBps: 0, years: 1 }).gains).toBe(0n);
  });
  it("safe to invest never goes negative and reports the shortfall", () => {
    const i = { income: 100n, fixedCosts: 80n, debtPlan: 30n, emergencyTopUp: 0n };
    expect(safeToInvestAmount(i)).toEqual(
      safeToInvest({ monthlyIncome: 100n, fixedCosts: 80n, debtPlan: 30n, emergencyTopUp: 0n }),
    );
    expect(safeToInvestAmount(i).amount).toBe(0n);
    expect(safeToInvestAmount(i).shortfall).toBe(10n);
  });
});
