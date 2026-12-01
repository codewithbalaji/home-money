import { describe, expect, it } from "vitest";
import { COUNTRY_PRESETS, DATE_FORMATS, getPreset, resolvePrefs } from "./presets";

describe("presets", () => {
  it("India is the default and falls back for unknown/empty", () => {
    expect(getPreset().currency).toBe("INR");
    expect(getPreset("zz").country).toBe("IN");
    expect(getPreset(null).country).toBe("IN");
    expect(getPreset("gb").country).toBe("GB");
  });
  it("every preset is internally valid", () => {
    for (const p of Object.values(COUNTRY_PRESETS)) {
      expect(DATE_FORMATS).toContain(p.date_format);
      expect(p.fy_start_month).toBeGreaterThanOrEqual(1);
      expect(p.fy_start_month).toBeLessThanOrEqual(12);
      expect(p.cycle_start_day).toBe(1);
    }
    expect(COUNTRY_PRESETS.IN.fy_start_month).toBe(4);
    expect(COUNTRY_PRESETS.US.fy_start_month).toBe(1);
  });
});

describe("resolvePrefs", () => {
  it("uses the India preset with no input", () => {
    const r = resolvePrefs();
    expect(r).toMatchObject({
      currency: "INR",
      timezone: "Asia/Kolkata",
      number_system: "indian",
      date_format: "DD/MM/YYYY",
      time_format: "12h",
      cycle_start_day: 1,
      short_amounts: true,
      hide_amounts: false,
    });
  });
  it("follows the household country preset", () => {
    const r = resolvePrefs(null, { country: "US" });
    expect(r).toMatchObject({
      currency: "USD",
      date_format: "MM/DD/YYYY",
      number_system: "international",
    });
  });
  it("household overrides preset; member overrides household", () => {
    const r = resolvePrefs(
      {
        date_format: "YYYY-MM-DD",
        time_format: "24h",
        number_system: "international",
        short_amounts: false,
        hide_amounts: true,
        locale: "en-GB",
      },
      {
        country: "IN",
        currency: "USD",
        timezone: "UTC",
        date_format: "D MMM YYYY",
        fy_start_month: 1,
        cycle_start_day: 25,
        week_start: "sunday",
        gold_unit: "gram",
      },
    );
    expect(r).toMatchObject({
      currency: "USD",
      timezone: "UTC",
      date_format: "YYYY-MM-DD",
      time_format: "24h",
      number_system: "international",
      fy_start_month: 1,
      cycle_start_day: 25,
      week_start: "sunday",
      gold_unit: "gram",
      short_amounts: false,
      hide_amounts: true,
      locale: "en-GB",
    });
  });
  it("household value used when member unset; explicit preset wins over country", () => {
    const r = resolvePrefs(
      {},
      { country: "IN", time_format: "24h", locale: "en-US" },
      COUNTRY_PRESETS.GB,
    );
    expect(r.time_format).toBe("24h");
    expect(r.locale).toBe("en-US");
    expect(r.country).toBe("GB");
    expect(r.currency).toBe("GBP");
  });
});
