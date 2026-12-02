import { describe, expect, it } from "vitest";

import {
  defaultSplit,
  initialSplit,
  monthlyInterest,
  type SplitContext,
  setAmount,
  setInterest,
  splitMismatch,
} from "./split";

// 20,00,000.00 outstanding at 9% a year -> 15,000.00 interest a month (minor units: paise)
const ctx: SplitContext = { currency: "INR", outstandingMinor: 200_000_000n, rateBps: 900 };

describe("loan payment split", () => {
  it("interest is outstanding x rate / 12", () => {
    expect(monthlyInterest(200_000_000n, 900)).toBe(1_500_000n);
    expect(monthlyInterest(200_000_000n, null)).toBe(0n);
    expect(monthlyInterest(200_000_000n, 0)).toBe(0n);
  });

  it("defaults: interest first, rest principal; interest never exceeds the amount", () => {
    expect(defaultSplit(2_000_000n, ctx)).toEqual({
      principalMinor: 500_000n,
      interestMinor: 1_500_000n,
    });
    expect(defaultSplit(1_000_000n, ctx)).toEqual({
      principalMinor: 0n,
      interestMinor: 1_000_000n,
    });
  });

  it("0% friend loan: everything is principal", () => {
    const s = initialSplit(500_000n, { ...ctx, rateBps: null });
    expect(s).toMatchObject({ amount: "5000.00", principal: "5000.00", interest: "0.00" });
  });

  it("changing the amount re-splits until the user edits a part", () => {
    const s = setAmount(initialSplit(2_000_000n, ctx), "25000", ctx);
    expect(s).toMatchObject({ principal: "10000.00", interest: "15000.00" });
    const edited = setInterest(s, "14000", ctx);
    expect(edited).toMatchObject({ principal: "11000.00", touched: true });
    const again = setAmount(edited, "30000", ctx);
    expect(again).toMatchObject({ interest: "14000", principal: "16000.00" });
    expect(splitMismatch(again, "INR")).toBe(false);
  });

  it("flags a split that does not add up", () => {
    const s = { amount: "100", principal: "60", interest: "30", touched: true };
    expect(splitMismatch(s, "INR")).toBe(true);
    expect(splitMismatch({ ...s, interest: "40" }, "INR")).toBe(false);
  });
});
