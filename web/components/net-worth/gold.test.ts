import { describe, expect, it } from "vitest";

import { daysBetween, goldInputToGrams, goldQuantity, trimZeros } from "./gold";

describe("gold units", () => {
  it("shows grams in the household unit", () => {
    expect(goldQuantity("40.000", "gram")).toBe("40");
    expect(goldQuantity("40.000", "sovereign")).toBe("5");
    expect(goldQuantity("10.000", "sovereign")).toBe("1.25");
    expect(goldQuantity("11.664", "tola")).toBe("1");
  });
  it("converts typed quantities back to grams", () => {
    expect(goldInputToGrams("5", "sovereign")).toBe("40.000");
    expect(goldInputToGrams("12.5", "gram")).toBe("12.500");
    expect(goldInputToGrams("abc", "gram")).toBeNull();
    expect(goldInputToGrams("1.2345", "gram")).toBeNull();
  });
  it("trims trailing zeros", () => {
    expect(trimZeros("50.000")).toBe("50");
    expect(trimZeros("10.500")).toBe("10.5");
    expect(trimZeros("100")).toBe("100");
  });
  it("counts days between dates", () => {
    expect(daysBetween("2026-11-24", "2026-12-01")).toBe(7);
  });
});
