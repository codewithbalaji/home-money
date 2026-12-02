import type { BudgetVsActual, DebtProgress } from "@home-money/backend/api";
import { describe, expect, it } from "vitest";

import { dueHref, latestGap, nearLimit, openLoans } from "./map";

const b = (id: string, pctUsed: number) => ({ categoryId: id, pctUsed }) as BudgetVsActual;

describe("overview block data", () => {
  it("lists only categories at 80% or more, worst first", () => {
    const rows = [b("a", 10), b("b", 79.9), b("c", 80), b("d", 140), b("e", 95)];
    expect(nearLimit(rows).map((r) => r.categoryId)).toEqual(["d", "e", "c"]);
    expect(nearLimit(rows, 2)).toHaveLength(2);
  });
  it("hides closed loans", () => {
    const rows = [{ status: "active" }, { status: "closed" }] as DebtProgress[];
    expect(openLoans(rows)).toHaveLength(1);
  });
  it("links bills to /bills and debt dates to their loan", () => {
    expect(dueHref({ kind: "bill", debtId: null })).toBe("/bills");
    expect(dueHref({ kind: "auction", debtId: "x" })).toBe("/loans/x");
    expect(dueHref({ kind: "debt_due", debtId: null })).toBe("/loans");
  });
  it("prefers the newest unresolved gap, else the newest check", () => {
    const checks = [
      { id: 1, gapMinor: 0n, resolution: "none" },
      { id: 2, gapMinor: 300n, resolution: "none" },
      { id: 3, gapMinor: 50n, resolution: "adjusted" },
    ];
    expect(latestGap(checks)?.id).toBe(2);
    expect(latestGap([checks[0] as (typeof checks)[number]])?.id).toBe(1);
    expect(latestGap([])).toBeNull();
  });
});
