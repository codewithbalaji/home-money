import type { MyContext } from "@home-money/backend/api";
import { describe, expect, it } from "vitest";

import { prefsFromContext } from "./prefs";

describe("prefsFromContext", () => {
  it("falls back to defaults without a context", () => {
    expect(prefsFromContext(null).currency).toBe("INR");
  });

  it("maps household and member rows", () => {
    const my = {
      household: {
        country_code: "IN",
        currency_code: "INR",
        timezone: "Asia/Kolkata",
        locale: "en-IN",
        fy_start_month: 4,
        week_start: 0,
        cycle_start_day: 25,
      },
      settings: { gold_unit: "gram" },
      preferences: {
        date_format: "YMD_ISO",
        time_format: "h24",
        number_system: null,
        compact_amounts: false,
        hide_amounts: true,
        locale: null,
      },
    } as unknown as MyContext;
    expect(prefsFromContext(my)).toMatchObject({
      cycle_start_day: 25,
      week_start: "sunday",
      date_format: "YYYY-MM-DD",
      time_format: "24h",
      short_amounts: false,
      hide_amounts: true,
      gold_unit: "gram",
    });
  });
});
