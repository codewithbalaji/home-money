import { describe, expect, it } from "vitest";

import { purgeDate } from "./deletion";

describe("purgeDate", () => {
  it("is seven days after the request in the household timezone", () => {
    expect(purgeDate("2026-12-01T10:00:00Z", "Asia/Kolkata")).toBe("2026-12-08");
  });
  it("uses the local day near midnight", () => {
    // 20:00Z is already the next day in Kolkata (+05:30).
    expect(purgeDate("2026-12-01T20:00:00Z", "Asia/Kolkata")).toBe("2026-12-09");
    expect(purgeDate("2026-12-01T20:00:00Z", "UTC")).toBe("2026-12-08");
  });
});
