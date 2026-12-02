import { describe, expect, it } from "vitest";

import { monthLabel, monthStart, pctChange, withQuery } from "./format";

describe("format helpers", () => {
  it("computes change vs previous", () => {
    expect(pctChange(110n, 100n)).toEqual({ direction: "up", percent: 10 });
    expect(pctChange(50, 100)).toEqual({ direction: "down", percent: 50 });
    expect(pctChange(100, 100)).toEqual({ direction: "flat", percent: 0 });
    expect(pctChange(5, 0)).toBeNull();
    expect(pctChange(0, 0)).toEqual({ direction: "flat", percent: 0 });
  });

  it("builds months", () => {
    expect(monthLabel("2026-12-15")).toBe("Dec 2026");
    expect(monthStart("2026-12-15", -5)).toBe("2026-07-01");
    expect(monthStart("2026-01-31", -1)).toBe("2025-12-01");
  });

  it("builds query strings from set values only", () => {
    expect(withQuery("/x", { a: "1", b: null, c: undefined })).toBe("/x?a=1");
    expect(withQuery("/x", {})).toBe("/x");
  });
});
