import { describe, expect, it } from "vitest";

import { whatIf } from "./what-if";

const base = { today: "2026-12-01", rateBps: 1200, outstandingMinor: 1_000_000n }; // 10,000 at 12%

describe("whatIf", () => {
  it("extra payment closes the loan sooner and saves interest", () => {
    const r = whatIf({ ...base, emiMinor: 100_000n, extraMinor: 100_000n });
    expect(r.base?.months).toBeGreaterThan(r.withExtra?.months ?? 0);
    expect(r.monthsSaved).toBe((r.base?.months ?? 0) - (r.withExtra?.months ?? 0));
    expect(r.interestSavedMinor).toBe(
      (r.base?.totalInterest ?? 0n) - (r.withExtra?.totalInterest ?? 0n),
    );
    expect(r.interestSavedMinor ?? 0n).toBeGreaterThan(0n);
  });

  it("zero extra changes nothing", () => {
    const r = whatIf({ ...base, emiMinor: 100_000n, extraMinor: 0n });
    expect(r.monthsSaved).toBe(0);
    expect(r.interestSavedMinor).toBe(0n);
  });

  it("friend loan at 0% with no EMI: only the extra payment closes it", () => {
    const r = whatIf({
      today: "2026-12-01",
      rateBps: null,
      outstandingMinor: 6_000_000n,
      emiMinor: null,
      extraMinor: 1_000_000n,
    });
    expect(r.base).toBeNull();
    expect(r.withExtra).toMatchObject({ months: 6, payoffOn: "2027-06-01", totalInterest: 0n });
    expect(r.monthsSaved).toBeNull();
  });

  it("an EMI that does not cover the interest never pays off", () => {
    const r = whatIf({ ...base, emiMinor: 5_000n, extraMinor: 0n });
    expect(r.base).toBeNull();
  });
});
