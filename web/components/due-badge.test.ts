import { describe, expect, it } from "vitest";

import { dueState } from "./due-badge";

describe("dueState", () => {
  it("bills: danger when overdue, with the day count", () => {
    expect(dueState(-2)).toEqual({ variant: "danger", key: "overdue", count: 2 });
  });
  it("bills: warning today and up to 3 days, neutral after", () => {
    expect(dueState(0)).toEqual({ variant: "warning", key: "today", count: 0 });
    expect(dueState(3)).toEqual({ variant: "warning", key: "inDays", count: 3 });
    expect(dueState(4)).toEqual({ variant: "neutral", key: "inDays", count: 4 });
  });
  it("auction: danger within 30 days, neutral beyond, danger once passed", () => {
    expect(dueState(28, "auction")).toEqual({ variant: "danger", key: "auctionIn", count: 28 });
    expect(dueState(30, "auction").variant).toBe("danger");
    expect(dueState(31, "auction").variant).toBe("neutral");
    expect(dueState(-1, "auction")).toEqual({ variant: "danger", key: "auctionPassed", count: 1 });
  });
});
