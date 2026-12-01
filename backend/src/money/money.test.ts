import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  currencyDecimals,
  currencySymbol,
  formatCompactMoney,
  formatMoney,
  formatSignedMoney,
  fromMinor,
  groupDigits,
  MoneyError,
  toMinor,
} from "./money";

const IN = { currency: "INR", numberSystem: "indian" } as const;
const INTL = { currency: "INR", numberSystem: "international" } as const;
const USD = { currency: "USD", numberSystem: "international" } as const;

describe("toMinor / fromMinor", () => {
  it("parses INR", () => {
    expect(toMinor("149.50", "INR")).toBe(14950n);
    expect(toMinor("149", "INR")).toBe(14900n);
    expect(toMinor("0.5", "INR")).toBe(50n);
    expect(toMinor(" 12 ", "INR")).toBe(1200n);
    expect(toMinor(149.5, "INR")).toBe(14950n);
    expect(toMinor("0", "INR")).toBe(0n);
  });
  it("JPY has 0 decimals, KWD 3", () => {
    expect(currencyDecimals("JPY")).toBe(0);
    expect(toMinor("500", "JPY")).toBe(500n);
    expect(() => toMinor("500.5", "JPY")).toThrow(MoneyError);
    expect(toMinor("1.234", "KWD")).toBe(1234n);
    expect(fromMinor(500n, "JPY")).toBe("500");
  });
  it("rejects bad input", () => {
    for (const bad of ["1.234", "-5", "", "abc", "1e3", "1,000", ".5", "5.", "NaN"]) {
      expect(() => toMinor(bad, "INR")).toThrow(MoneyError);
    }
    expect(() => toMinor(Number.NaN, "INR")).toThrow(MoneyError);
    expect(() => toMinor(Number.POSITIVE_INFINITY, "INR")).toThrow(MoneyError);
    expect(() => toMinor(-1, "INR")).toThrow(MoneyError);
    expect(() => toMinor("1", "NOPE1")).toThrow(MoneyError);
  });
  it("fromMinor", () => {
    expect(fromMinor(14950n, "INR")).toBe("149.50");
    expect(fromMinor(5n, "INR")).toBe("0.05");
    expect(fromMinor(0n, "INR")).toBe("0.00");
    expect(fromMinor(-14950n, "INR")).toBe("-149.50");
  });
  it("round-trips (property)", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: 10n ** 18n }),
        fc.constantFrom("INR", "USD", "JPY", "KWD"),
        (minor, cur) => {
          expect(toMinor(fromMinor(minor, cur), cur)).toBe(minor);
        },
      ),
    );
    fc.assert(
      fc.property(fc.nat({ max: 10 ** 9 }), fc.nat({ max: 99 }), (w, f) => {
        const s = `${w}.${String(f).padStart(2, "0")}`;
        expect(fromMinor(toMinor(s, "INR"), "INR")).toBe(s);
      }),
    );
  });
});

describe("formatMoney", () => {
  it("groups by number system", () => {
    expect(formatMoney(12500000n, IN)).toBe("₹1,25,000");
    expect(formatMoney(12500000n, INTL)).toBe("₹125,000");
    expect(formatMoney(12500000000n, IN)).toBe("₹12,50,00,000");
    expect(formatMoney(100n, IN)).toBe("₹1");
    expect(formatMoney(0n, IN)).toBe("₹0");
    expect(formatMoney(99900n, IN)).toBe("₹999");
    expect(formatMoney(100000n, IN)).toBe("₹1,000");
  });
  it("decimals only when non-zero", () => {
    expect(formatMoney(14950n, IN)).toBe("₹149.50");
    expect(formatMoney(5n, IN)).toBe("₹0.05");
    expect(formatMoney(14900n, IN)).toBe("₹149");
    expect(formatMoney(150n, USD)).toBe("$1.50");
    expect(formatMoney(500n, { currency: "JPY", numberSystem: "international" })).toBe("¥500");
  });
  it("uses U+2212 for negatives", () => {
    expect(formatMoney(-14950n, IN)).toBe("−₹149.50");
  });
  it("compact flag delegates", () => {
    expect(formatMoney(12500000n, { ...IN, compact: true })).toBe("₹1.25L");
  });
  it("symbol", () => {
    expect(currencySymbol("INR")).toBe("₹");
    expect(currencySymbol("GBP", "en-GB")).toBe("£");
  });
});

describe("formatCompactMoney", () => {
  it("indian", () => {
    expect(formatCompactMoney(12500000n, IN)).toBe("₹1.25L");
    expect(formatCompactMoney(2300000000n, IN)).toBe("₹2.3Cr");
    expect(formatCompactMoney(10000000n, IN)).toBe("₹1L");
    expect(formatCompactMoney(1000000000n, IN)).toBe("₹1Cr");
    expect(formatCompactMoney(1250000000000n, IN)).toBe("₹1250Cr");
  });
  it("international", () => {
    expect(formatCompactMoney(12500000n, INTL)).toBe("₹125K");
    expect(formatCompactMoney(230000000n, INTL)).toBe("₹2.3M");
    expect(formatCompactMoney(2300000000n, USD)).toBe("$23M");
    expect(formatCompactMoney(500000000000n, USD)).toBe("$5B");
  });
  it("small amounts fall back to full format", () => {
    expect(formatCompactMoney(1234500n, IN)).toBe("₹12,345");
    expect(formatCompactMoney(14950n, IN)).toBe("₹149.50");
    expect(formatCompactMoney(0n, USD)).toBe("$0");
  });
  it("promotes 99.999L to 1Cr", () => {
    expect(formatCompactMoney(999999900n, IN)).toBe("₹1Cr");
    expect(formatCompactMoney(99994000000n, USD)).toBe("$999.94M");
    expect(formatCompactMoney(99999900000n, USD)).toBe("$1B");
  });
  it("negatives", () => {
    expect(formatCompactMoney(-12500000n, IN)).toBe("−₹1.25L");
  });
});

describe("formatSignedMoney", () => {
  it("expense/income/transfer", () => {
    expect(formatSignedMoney(50000n, "expense", IN)).toBe("−₹500");
    expect(formatSignedMoney(50000n, "income", IN)).toBe("+₹500");
    expect(formatSignedMoney(50000n, "transfer", IN)).toBe("₹500");
    expect(formatSignedMoney(-50000n, "income", IN)).toBe("+₹500");
  });
});

describe("groupDigits", () => {
  it("handles short and long", () => {
    expect(groupDigits("12", "indian")).toBe("12");
    expect(groupDigits("1234", "indian")).toBe("1,234");
    expect(groupDigits("1234567", "indian")).toBe("12,34,567");
    expect(groupDigits("1234567", "international")).toBe("1,234,567");
  });
});
