import { describe, expect, it } from "vitest";

import { isIsoDate, periodLabel, periodParam, resolvePeriod } from "@/lib/period";
import { filterParsers } from "@/lib/search-params";

const today = "2026-12-10";

describe("resolvePeriod", () => {
  it("defaults to the current calendar month", () => {
    const p = resolvePeriod({ today, cycleStartDay: 1 });
    expect(p.range).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(p.isCurrent).toBe(true);
    expect(p.next).toBeNull();
    expect(p.prev).toBe("2026-11-01");
  });

  it("honours a salary cycle day", () => {
    const p = resolvePeriod({ today, cycleStartDay: 25 });
    expect(p.range).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(p.prev).toBe("2026-10-25");
  });

  it("uses the URL value and offers a next period", () => {
    const p = resolvePeriod({ param: "2026-10-01", today, cycleStartDay: 1 });
    expect(p.range.start).toBe("2026-10-01");
    expect(p.isCurrent).toBe(false);
    expect(p.next).toBe("2026-11-01");
  });

  it("falls back to current for invalid or future values", () => {
    expect(resolvePeriod({ param: "nonsense", today, cycleStartDay: 1 }).range.start).toBe(
      "2026-12-01",
    );
    expect(resolvePeriod({ param: "2027-05-01", today, cycleStartDay: 1 }).isCurrent).toBe(true);
    expect(resolvePeriod({ param: "2026-02-31", today, cycleStartDay: 1 }).isCurrent).toBe(true);
  });

  it("walks back across a year boundary", () => {
    const p = resolvePeriod({ param: "2026-01-01", today, cycleStartDay: 1 });
    expect(p.prev).toBe("2025-12-01");
  });
});

describe("periodParam", () => {
  it("is null for the current cycle (clean URL) and the start date otherwise", () => {
    expect(periodParam("2026-12-01", today, 1)).toBeNull();
    expect(periodParam("2026-11-01", today, 1)).toBe("2026-11-01");
  });
});

describe("periodLabel", () => {
  const fmt = (iso: string) => iso;
  it("month name for day 1, date span otherwise", () => {
    expect(periodLabel({ start: "2026-12-01", end: "2026-12-31" }, 1, fmt)).toBe("Dec 2026");
    expect(periodLabel({ start: "2026-11-25", end: "2026-12-24" }, 25, fmt)).toBe(
      "2026-11-25 – 2026-12-24",
    );
  });
});

describe("isIsoDate / URL parsers", () => {
  it("validates calendar dates", () => {
    expect(isIsoDate("2026-12-01")).toBe(true);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it("filter params are plain strings that round-trip", () => {
    expect(filterParsers.period.parse("2026-11-01")).toBe("2026-11-01");
    expect(filterParsers.member.serialize("abc")).toBe("abc");
  });
});
