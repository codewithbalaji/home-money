import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { amortize, emi, interestSaved, payoffDate, refinanceCompare } from "./loans";
import { roundDiv } from "./rounding";

describe("roundDiv", () => {
  it("rounds half away from zero", () => {
    expect(roundDiv(5n, 2n)).toBe(3n);
    expect(roundDiv(-5n, 2n)).toBe(-3n);
    expect(roundDiv(4n, 3n)).toBe(1n);
    expect(roundDiv(-4n, 3n)).toBe(-1n);
    expect(roundDiv(5n, -2n)).toBe(-3n);
    expect(() => roundDiv(1n, 0n)).toThrow();
  });
});

describe("emi", () => {
  it("matches bank values", () => {
    expect(emi(100_000_000n, 850, 240)).toBe(867_823n); // ₹10L @ 8.5% 20y = ₹8,678.23
    expect(emi(50_000_000n, 1050, 60)).toBe(1_074_695n); // ₹5L @ 10.5% 5y = ₹10,746.95
  });
  it("handles zero interest", () => {
    expect(emi(1_000_000n, 0, 10)).toBe(100_000n);
    expect(emi(1_000_001n, 0, 3)).toBe(333_334n);
  });
  it("validates input", () => {
    expect(() => emi(1n, 100, 0)).toThrow();
    expect(() => emi(-1n, 100, 12)).toThrow();
    expect(() => emi(1n, -1, 12)).toThrow();
    expect(() => emi(1n, 1.5, 12)).toThrow();
  });
});

const base = { principal: 100_000_000n, rateBps: 850, emi: 867_823n, startOn: "2026-01-31" };

describe("amortize", () => {
  it("clears the loan close to the tenure", () => {
    const a = amortize(base);
    if (a.neverPaysOff) throw new Error("unexpected");
    expect(a.months).toBe(240);
    expect(a.schedule[0]?.interest).toBe(708_333n); // 10,00,000 * 8.5%/12
    expect(a.schedule[0]?.date).toBe("2026-02-28");
    expect(a.schedule.at(-1)?.balance).toBe(0n);
    expect(a.payoffDate).toBe("2046-01-31");
    expect(a.totalPaid).toBe(a.totalInterest + base.principal);
  });
  it("zero interest friend loan", () => {
    const a = amortize({ principal: 1_000_000n, rateBps: 0, emi: 300_000n, startOn: "2026-01-01" });
    if (a.neverPaysOff) throw new Error("unexpected");
    expect(a.months).toBe(4);
    expect(a.totalInterest).toBe(0n);
    expect(a.schedule.at(-1)?.payment).toBe(100_000n);
  });
  it("extra payment shortens the loan", () => {
    const a = amortize(base);
    const b = amortize({ ...base, extraMonthly: 500_000n });
    const saved = interestSaved(a, b);
    expect(saved?.monthsSaved).toBeGreaterThan(0);
    expect(saved?.interestSaved).toBeGreaterThan(0n);
    expect(payoffDate({ ...base, extraMonthly: 500_000n })).toBe(
      b.neverPaysOff ? null : b.payoffDate,
    );
  });
  it("detects never-paying loans", () => {
    expect(amortize({ ...base, emi: 708_333n })).toEqual({ neverPaysOff: true });
    expect(amortize({ ...base, emi: 0n, rateBps: 0 })).toEqual({ neverPaysOff: true });
    expect(payoffDate({ ...base, emi: 100n })).toBeNull();
    expect(interestSaved({ neverPaysOff: true }, amortize(base))).toBeNull();
    expect(interestSaved(amortize(base), { neverPaysOff: true })).toBeNull();
  });
  it("guards the iteration cap and bad input", () => {
    const tiny = amortize({
      principal: 100_000_000n,
      rateBps: 100,
      emi: 100_000n,
      startOn: "2026-01-01",
    });
    expect(tiny).toEqual({ neverPaysOff: true });
    expect(() => amortize({ ...base, extraMonthly: -1n })).toThrow();
  });
  it("zero principal is an empty schedule", () => {
    const a = amortize({ ...base, principal: 0n });
    expect(a).toMatchObject({ neverPaysOff: false, months: 0, payoffDate: null });
  });
  it("property: principal parts sum to principal and balance reaches 0", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 1_000n, max: 50_000_000_00n }),
        fc.integer({ min: 0, max: 3600 }),
        fc.integer({ min: 1, max: 360 }),
        fc.bigInt({ min: 0n, max: 100_000n }),
        (principal, rateBps, months, extra) => {
          const e = emi(principal, rateBps, months);
          const a = amortize({
            principal,
            rateBps,
            emi: e,
            extraMonthly: extra,
            startOn: "2026-01-01",
          });
          if (a.neverPaysOff) return true; // only possible for degenerate tiny EMIs
          const sum = a.schedule.reduce((s, r) => s + r.principal, 0n);
          return sum === principal && a.schedule.at(-1)?.balance === 0n && a.months <= months + 1;
        },
      ),
    );
  });
});

describe("refinanceCompare", () => {
  it("shows savings and break-even", () => {
    const r = refinanceCompare({
      outstanding: 50_000_000n,
      oldRateBps: 1050,
      newRateBps: 900,
      oldMonthsLeft: 120,
      feeMinor: 500_000n,
    });
    expect(r.emiDifference).toBe(r.oldEmi - r.newEmi);
    expect(r.emiDifference).toBeGreaterThan(0n);
    expect(r.interestDifference).toBeGreaterThan(0n);
    expect(r.netSaving).toBe(r.interestDifference - 500_000n);
    expect(r.breakEvenMonths).toBe(Number((500_000n + r.emiDifference - 1n) / r.emiDifference));
  });
  it("no fee means zero break-even; higher new rate has none", () => {
    const a = refinanceCompare({
      outstanding: 1_000_000n,
      oldRateBps: 1000,
      newRateBps: 900,
      oldMonthsLeft: 24,
    });
    expect(a.breakEvenMonths).toBe(0);
    expect(a.feeMinor).toBe(0n);
    const b = refinanceCompare({
      outstanding: 1_000_000n,
      oldRateBps: 900,
      newRateBps: 1000,
      oldMonthsLeft: 24,
    });
    expect(b.breakEvenMonths).toBeNull();
  });
});
