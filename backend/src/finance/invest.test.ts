import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  formatGrams,
  goldRateFor,
  goldValue,
  gramsToUnit,
  incomeStats,
  parseGrams,
  safeToInvest,
  sipFutureValue,
  unitToGrams,
} from "./invest";

describe("sipFutureValue (annuity-due)", () => {
  it("matches the closed form", () => {
    // ₹5,000/month, 12%, 10y, annuity-due: 5000*((1.01^120-1)/0.01)*1.01 = 1,161,695.38
    const fv = sipFutureValue(500_000n, 1200, 120);
    expect(Number(fv) / 100).toBeCloseTo(1_161_695.38, 0);
  });
  it("zero return and zero months", () => {
    expect(sipFutureValue(100n, 0, 12)).toBe(1200n);
    expect(sipFutureValue(100n, 1200, 0)).toBe(0n);
  });
  it("validates", () => {
    expect(() => sipFutureValue(1n, 100, -1)).toThrow();
    expect(() => sipFutureValue(-1n, 100, 1)).toThrow();
  });
  it("property: at least the amount invested", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: 10_000_000n }),
        fc.integer({ min: 0, max: 2500 }),
        fc.integer({ min: 0, max: 360 }),
        (p, r, n) => {
          return sipFutureValue(p, r, n) >= p * BigInt(n);
        },
      ),
    );
  });
});

describe("gold", () => {
  it("parses and formats grams", () => {
    expect(parseGrams("12.5")).toBe(12500n);
    expect(parseGrams(8)).toBe(8000n);
    expect(formatGrams(12500n)).toBe("12.500");
    expect(formatGrams(5n)).toBe("0.005");
    expect(() => parseGrams("1.2345")).toThrow();
    expect(() => parseGrams("-1")).toThrow();
  });
  it("converts units", () => {
    expect(unitToGrams(1, "sovereign")).toBe("8.000");
    expect(unitToGrams("2.5", "sovereign")).toBe("20.000");
    expect(unitToGrams(1, "tola")).toBe("11.664");
    expect(unitToGrams(1, "gram")).toBe("1.000");
    expect(gramsToUnit("16", "sovereign")).toBe("2.000");
    expect(gramsToUnit("11.664", "tola")).toBe("1.000");
    expect(gramsToUnit("5", "gram")).toBe("5.000");
  });
  it("values gold", () => {
    // 16 g at ₹6,500/g
    expect(goldValue("16", 22, 650_000n)).toBe(10_400_000n);
    expect(goldValue("0.001", 24, 650_000n)).toBe(650n);
    expect(() => goldValue("1", 18 as 22, 1n)).toThrow();
    expect(() => goldValue("1", 22, -1n)).toThrow();
  });
  it("derives missing purity rates", () => {
    expect(goldRateFor(22, { rate22k: 600n, rate24k: 700n })).toBe(600n);
    expect(goldRateFor(22, { rate24k: 2400n })).toBe(2200n);
    expect(goldRateFor(24, { rate22k: 2200n })).toBe(2400n);
    expect(goldRateFor(24, { rate24k: 5n })).toBe(5n);
    expect(goldRateFor(22, {})).toBeNull();
    expect(goldRateFor(24, {})).toBeNull();
  });
});

describe("safeToInvest", () => {
  it("subtracts commitments and floors at zero", () => {
    const a = safeToInvest({
      monthlyIncome: 100n,
      fixedCosts: 40n,
      debtPlan: 30n,
      emergencyTopUp: 10n,
    });
    expect(a).toMatchObject({ amount: 20n, surplus: 20n, shortfall: 0n });
    const b = safeToInvest({
      monthlyIncome: 50n,
      fixedCosts: 40n,
      debtPlan: 30n,
      emergencyTopUp: 10n,
    });
    expect(b).toMatchObject({ amount: 0n, surplus: -30n, shortfall: 30n });
    expect(b.breakdown.debtPlan).toBe(30n);
  });
});

describe("incomeStats", () => {
  it("computes", () => {
    expect(incomeStats([500_000n, 1_800_000n, 900_000n])).toEqual({
      count: 3,
      total: 3_200_000n,
      average: 1_066_667n,
      min: 500_000n,
      max: 1_800_000n,
    });
  });
  it("empty", () => {
    expect(incomeStats([]).count).toBe(0);
  });
});
