import type { MyContext } from "@home-money/backend/api";
import {
  type DateFormat,
  type HouseholdSettings,
  type MemberPreferences,
  type ResolvedPrefs,
  resolvePrefs,
  type TimeFormat,
  type WeekStart,
} from "@home-money/backend/locale";

const DATE_FORMATS: Record<string, DateFormat> = {
  DMY_SLASH: "DD/MM/YYYY",
  DMY_DASH: "DD-MM-YYYY",
  D_MON_Y: "D MMM YYYY",
  MDY_SLASH: "MM/DD/YYYY",
  YMD_ISO: "YYYY-MM-DD",
};
const TIME_FORMATS: Record<string, TimeFormat> = { h12: "12h", h24: "24h" };
const WEEK_STARTS: Record<number, WeekStart> = { 0: "sunday", 1: "monday", 6: "saturday" };

/** Map the `my_context()` rows (DB enums) to resolved display prefs. */
export function prefsFromContext(my: MyContext | null): ResolvedPrefs {
  if (!my) return resolvePrefs();
  const { household: h, settings: s, preferences: p } = my;
  const household: HouseholdSettings = {
    country: h.country_code,
    currency: h.currency_code,
    timezone: h.timezone,
    locale: h.locale,
    fy_start_month: h.fy_start_month,
    week_start: WEEK_STARTS[h.week_start] ?? null,
    cycle_start_day: h.cycle_start_day,
    gold_unit: s.gold_unit,
  };
  const member: MemberPreferences = p
    ? {
        date_format: p.date_format ? DATE_FORMATS[p.date_format] : null,
        time_format: p.time_format ? TIME_FORMATS[p.time_format] : null,
        number_system: p.number_system,
        short_amounts: p.compact_amounts,
        hide_amounts: p.hide_amounts,
        locale: p.locale,
      }
    : {};
  return resolvePrefs(member, household);
}
