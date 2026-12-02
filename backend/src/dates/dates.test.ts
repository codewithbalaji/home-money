import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DATE_FORMATS } from "../locale/presets";
import {
  addDays,
  addMonths,
  cycleRange,
  dateInZone,
  formatDate,
  formatTime,
  fyLabel,
  fyRange,
  parseIsoDate,
  timeInZone,
  todayIn,
  toIsoDate,
} from "./dates";

const KOL = "Asia/Kolkata"; // UTC+5:30
const NY = "America/New_York"; // UTC-5 / -4

describe("todayIn", () => {
  it("rolls over at local midnight, not UTC midnight (Kolkata)", () => {
    // 2026-12-01 18:29 UTC = 23:59 IST on Dec 1; 18:30 UTC = 00:00 IST Dec 2
    expect(todayIn(KOL, new Date("2026-12-01T18:29:59Z"))).toBe("2026-12-01");
    expect(todayIn(KOL, new Date("2026-12-01T18:30:00Z"))).toBe("2026-12-02");
    expect(todayIn("UTC", new Date("2026-12-01T18:30:00Z"))).toBe("2026-12-01");
  });
  it("negative-offset tz is still the previous day just after UTC midnight", () => {
    expect(todayIn(NY, new Date("2026-12-02T00:30:00Z"))).toBe("2026-12-01");
    expect(todayIn(NY, new Date("2026-12-02T05:00:00Z"))).toBe("2026-12-02");
    // DST: July is UTC-4
    expect(todayIn(NY, new Date("2026-07-02T03:59:00Z"))).toBe("2026-07-01");
  });
  it("defaults to current time", () => {
    expect(todayIn(KOL)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dateInZone(KOL, new Date("2026-01-01T00:00:00Z"))).toBe("2026-01-01");
  });
  it("timeInZone", () => {
    expect(timeInZone(KOL, new Date("2026-12-01T18:30:00Z"))).toBe("00:00");
    expect(timeInZone(NY, new Date("2026-12-02T02:15:00Z"))).toBe("21:15");
  });
});

describe("date arithmetic", () => {
  it("parse/validate", () => {
    expect(parseIsoDate("2026-02-28")).toEqual({ y: 2026, m: 2, d: 28 });
    expect(() => parseIsoDate("2026-02-30")).toThrow();
    expect(() => parseIsoDate("26-02-03")).toThrow();
    expect(() => parseIsoDate("2026-13-01")).toThrow();
  });
  it("addDays / addMonths", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-11-15", 3)).toBe("2027-02-15");
    expect(addMonths("2026-01-15", -2)).toBe("2025-11-15");
    expect(toIsoDate(2026, 14, 1)).toBe("2027-02-01");
  });
});

describe("cycleRange", () => {
  it("day 1 is the calendar month", () => {
    expect(cycleRange("2026-12-10", 1)).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(cycleRange("2026-02-28", 1)).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(cycleRange("2028-02-10", 1)).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });
  it("day 25 cycles", () => {
    expect(cycleRange("2026-12-10", 25)).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(cycleRange("2026-12-24", 25)).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(cycleRange("2026-12-25", 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
    expect(cycleRange("2027-01-05", 25)).toEqual({ start: "2026-12-25", end: "2027-01-24" });
    expect(cycleRange("2026-01-05", 25)).toEqual({ start: "2025-12-25", end: "2026-01-24" });
  });
  it("accepts a Date with timezone", () => {
    // 2026-12-24 20:00 UTC is already Dec 25 in Kolkata -> new cycle
    const at = new Date("2026-12-24T20:00:00Z");
    expect(cycleRange(at, 25, KOL).start).toBe("2026-12-25");
    expect(cycleRange(at, 25, NY).start).toBe("2026-11-25");
    expect(() => cycleRange(at, 25)).toThrow();
  });
  it("validates day", () => {
    expect(() => cycleRange("2026-12-10", 0)).toThrow();
    expect(() => cycleRange("2026-12-10", 29)).toThrow();
    expect(() => cycleRange("2026-12-10", 1.5)).toThrow();
  });
  it("every date lies in its own range and ranges tile (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20000 }), fc.integer({ min: 1, max: 28 }), (n, day) => {
        const date = addDays("2000-01-01", n);
        const r = cycleRange(date, day);
        expect(r.start <= date && date <= r.end).toBe(true);
        expect(cycleRange(addDays(r.end, 1), day).start).toBe(addDays(r.end, 1));
        expect(cycleRange(r.start, day)).toEqual(r);
      }),
    );
  });
});

describe("fyRange", () => {
  it("April start", () => {
    expect(fyRange("2026-12-01", 4)).toEqual({ start: "2026-04-01", end: "2027-03-31" });
    expect(fyRange("2027-03-31", 4)).toEqual({ start: "2026-04-01", end: "2027-03-31" });
    expect(fyRange("2027-04-01", 4)).toEqual({ start: "2027-04-01", end: "2028-03-31" });
    expect(fyRange("2026-01-15", 4)).toEqual({ start: "2025-04-01", end: "2026-03-31" });
  });
  it("January start", () => {
    expect(fyRange("2026-12-31", 1)).toEqual({ start: "2026-01-01", end: "2026-12-31" });
    expect(fyRange("2026-01-01", 1)).toEqual({ start: "2026-01-01", end: "2026-12-31" });
  });
  it("Date + tz and validation", () => {
    expect(fyRange(new Date("2027-03-31T20:00:00Z"), 4, KOL).start).toBe("2027-04-01");
    expect(fyRange(new Date("2027-03-31T20:00:00Z"), 4, NY).start).toBe("2026-04-01");
    expect(() => fyRange("2026-01-01", 0)).toThrow();
    expect(() => fyRange("2026-01-01", 13)).toThrow();
  });
  it("label", () => {
    expect(fyLabel("2026-12-01", 4)).toBe("FY 2026-27");
    expect(fyLabel("2099-12-01", 4)).toBe("FY 2099-00");
    expect(fyLabel("2026-12-01", 1)).toBe("FY 2026");
  });
});

describe("formatDate", () => {
  const d = "2026-12-01";
  const expected: Record<(typeof DATE_FORMATS)[number], string> = {
    "DD/MM/YYYY": "01/12/2026",
    "DD-MM-YYYY": "01-12-2026",
    "D MMM YYYY": "1 Dec 2026",
    "MM/DD/YYYY": "12/01/2026",
    "YYYY-MM-DD": "2026-12-01",
  };
  it.each(DATE_FORMATS)("%s", (f) => {
    expect(formatDate(d, { date_format: f })).toBe(expected[f]);
  });
  it("Date instance uses timezone", () => {
    const at = new Date("2026-12-01T20:00:00Z");
    expect(formatDate(at, { date_format: "DD/MM/YYYY", timezone: KOL })).toBe("02/12/2026");
    expect(formatDate(at, { date_format: "DD/MM/YYYY", timezone: NY })).toBe("01/12/2026");
    expect(() => formatDate(at, { date_format: "DD/MM/YYYY" })).toThrow();
  });
});

describe("formatTime", () => {
  it("12h", () => {
    expect(formatTime("21:00", { time_format: "12h" })).toBe("9:00 PM");
    expect(formatTime("00:05", { time_format: "12h" })).toBe("12:05 AM");
    expect(formatTime("12:00:00", { time_format: "12h" })).toBe("12:00 PM");
    expect(formatTime("09:30", { time_format: "12h" })).toBe("9:30 AM");
  });
  it("24h", () => {
    expect(formatTime("21:00", { time_format: "24h" })).toBe("21:00");
    expect(formatTime("09:05:30", { time_format: "24h" })).toBe("09:05");
  });
  it("Date instance with tz; invalid input", () => {
    const at = new Date("2026-12-01T18:30:00Z");
    expect(formatTime(at, { time_format: "12h", timezone: KOL })).toBe("12:00 AM");
    expect(formatTime(at, { time_format: "24h", timezone: NY })).toBe("13:30");
    expect(() => formatTime(at, { time_format: "24h" })).toThrow();
    expect(() => formatTime("25:00", { time_format: "24h" })).toThrow();
    expect(() => formatTime("nope", { time_format: "24h" })).toThrow();
  });
});

describe("formatDate month names follow the UI locale", () => {
  const base = { date_format: "D MMM YYYY" as const };
  it("keeps English by default and for English locales", () => {
    expect(formatDate("2026-12-01", base)).toBe("1 Dec 2026");
    expect(formatDate("2026-12-01", { ...base, locale: "en-IN" })).toBe("1 Dec 2026");
    expect(formatDate("2026-12-01", { ...base, locale: null })).toBe("1 Dec 2026");
    expect(formatDate("2026-12-01", { ...base, locale: "fr-FR" })).toBe("1 Dec 2026");
  });
  it("uses Tamil month names for ta locales", () => {
    expect(formatDate("2026-12-01", { ...base, locale: "ta-IN" })).toBe("1 டிச 2026");
    expect(formatDate("2026-04-09", { ...base, locale: "ta" })).toBe("9 ஏப் 2026");
  });
  it("does not change numeric formats", () => {
    expect(formatDate("2026-12-01", { date_format: "DD/MM/YYYY", locale: "ta-IN" })).toBe(
      "01/12/2026",
    );
  });
});
