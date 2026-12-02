import { describe, expect, it } from "vitest";
import { daysUntil, nextDueOn } from "./bills";

describe("nextDueOn", () => {
  it("steps by frequency", () => {
    expect(nextDueOn("2026-01-05", "monthly", 5)).toBe("2026-02-05");
    expect(nextDueOn("2026-01-05", "bimonthly", 5)).toBe("2026-03-05");
    expect(nextDueOn("2026-01-05", "quarterly", 5)).toBe("2026-04-05");
    expect(nextDueOn("2026-01-05", "yearly", 5)).toBe("2027-01-05");
    expect(nextDueOn("2026-12-05", "monthly", 5)).toBe("2027-01-05");
  });
  it("clamps to month end and recovers", () => {
    expect(nextDueOn("2026-01-31", "monthly", 31)).toBe("2026-02-28");
    expect(nextDueOn("2026-02-28", "monthly", 31)).toBe("2026-03-31");
    expect(nextDueOn("2028-01-31", "monthly", 31)).toBe("2028-02-29");
    expect(nextDueOn("2027-12-31", "bimonthly", 31)).toBe("2028-02-29");
    expect(nextDueOn("2027-02-28", "yearly", 29)).toBe("2028-02-29");
  });
  it("once never recurs", () => {
    expect(nextDueOn("2026-01-05", "once", 5)).toBeNull();
  });
  it("rejects bad due days", () => {
    expect(() => nextDueOn("2026-01-05", "monthly", 0)).toThrow();
    expect(() => nextDueOn("2026-01-05", "monthly", 32)).toThrow();
    expect(() => nextDueOn("2026-01-05", "monthly", 1.5)).toThrow();
  });
});

describe("daysUntil", () => {
  it("counts days, negative when overdue", () => {
    expect(daysUntil("2026-03-01", "2026-02-27")).toBe(2);
    expect(daysUntil("2026-03-01", "2026-03-01")).toBe(0);
    expect(daysUntil("2026-02-27", "2026-03-01")).toBe(-2);
    expect(daysUntil("2027-01-01", "2026-01-01")).toBe(365);
  });
});
