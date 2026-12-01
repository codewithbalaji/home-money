import type { BillRecord } from "@home-money/backend/api";
import { describe, expect, it } from "vitest";

import { groupBills } from "./grouping";

const bill = (name: string, nextDueOn: string, isActive = true): BillRecord => ({
  id: name,
  name,
  categoryId: "c",
  amountMinor: 100n,
  isAmountVariable: false,
  frequency: "monthly",
  dueDay: 1,
  nextDueOn,
  defaultWalletId: null,
  debtId: null,
  remindDaysBefore: 3,
  isActive,
});

describe("groupBills", () => {
  const today = "2026-12-10";
  const g = groupBills(
    [
      bill("later2", "2026-12-30"),
      bill("overdue", "2026-12-08"),
      bill("today", "2026-12-10"),
      bill("edge", "2026-12-17"),
      bill("later1", "2026-12-18"),
      bill("off", "2026-12-09", false),
    ],
    today,
  );

  it("splits into overdue, this week (0-7 days) and later", () => {
    expect(g.overdue.map((b) => b.name)).toEqual(["overdue"]);
    expect(g.week.map((b) => b.name)).toEqual(["today", "edge"]);
    expect(g.later.map((b) => b.name)).toEqual(["later1", "later2"]);
  });

  it("puts deactivated bills in their own group and adds days", () => {
    expect(g.inactive.map((b) => b.name)).toEqual(["off"]);
    expect(g.overdue[0]?.days).toBe(-2);
  });
});
