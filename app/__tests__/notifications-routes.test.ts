import { routeForNotification } from "../lib/notifications/routes";

describe("routeForNotification", () => {
  it("daily nudge opens Quick Add", () => {
    expect(routeForNotification({ type: "daily_nudge" })).toBe("/add");
  });
  it("bills open the bills list", () => {
    expect(routeForNotification({ type: "bill_due", refId: "b1" })).toBe("/(tabs)/plan/bills");
  });
  it("auction and loan due open the loan detail", () => {
    expect(routeForNotification({ type: "auction_warning", refId: "d1" })).toEqual({
      pathname: "/(tabs)/plan/loans/[id]",
      params: { id: "d1" },
    });
    expect(routeForNotification({ type: "debt_due", refId: "d2" })).toEqual({
      pathname: "/(tabs)/plan/loans/[id]",
      params: { id: "d2" },
    });
  });
  it("monthly summary opens the report", () => {
    expect(routeForNotification({ type: "monthly_summary" })).toBe("/(tabs)/report");
  });
  it("ignores unknown or malformed payloads", () => {
    for (const bad of [
      null,
      undefined,
      "x",
      3,
      {},
      { type: "other" },
      { type: "auction_warning" },
      { type: "auction_warning", refId: "" },
    ]) {
      expect(routeForNotification(bad)).toBeNull();
    }
  });
});
