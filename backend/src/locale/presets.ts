/**
 * Country presets + preference resolution. Spec: docs/SETTINGS.md §1, §2, §3.
 * This is the ONLY place locale defaults (currency, timezone, formats) may be hard-coded.
 */

export type DateFormat = "DD/MM/YYYY" | "DD-MM-YYYY" | "D MMM YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
export const DATE_FORMATS: readonly DateFormat[] = [
  "DD/MM/YYYY",
  "DD-MM-YYYY",
  "D MMM YYYY",
  "MM/DD/YYYY",
  "YYYY-MM-DD",
];
export type TimeFormat = "12h" | "24h";
export type NumberSystem = "indian" | "international";
export type WeekStart = "monday" | "sunday" | "saturday";
export type GoldUnit = "gram" | "sovereign" | "tola";

export interface CountryPreset {
  country: string; // ISO 3166-1 alpha-2
  name: string;
  currency: string; // ISO 4217
  timezone: string; // IANA
  locale: string; // BCP 47
  date_format: DateFormat;
  time_format: TimeFormat;
  number_system: NumberSystem;
  fy_start_month: number; // 1-12
  week_start: WeekStart;
  gold_unit: GoldUnit;
  cycle_start_day: number; // 1-28
}

export const COUNTRY_PRESETS = {
  IN: {
    country: "IN",
    name: "India",
    currency: "INR",
    timezone: "Asia/Kolkata",
    locale: "en-IN",
    date_format: "DD/MM/YYYY",
    time_format: "12h",
    number_system: "indian",
    fy_start_month: 4,
    week_start: "monday",
    gold_unit: "sovereign",
    cycle_start_day: 1,
  },
  US: {
    country: "US",
    name: "United States",
    currency: "USD",
    timezone: "America/New_York",
    locale: "en-US",
    date_format: "MM/DD/YYYY",
    time_format: "12h",
    number_system: "international",
    fy_start_month: 1,
    week_start: "sunday",
    gold_unit: "gram",
    cycle_start_day: 1,
  },
  GB: {
    country: "GB",
    name: "United Kingdom",
    currency: "GBP",
    timezone: "Europe/London",
    locale: "en-GB",
    date_format: "DD/MM/YYYY",
    time_format: "24h",
    number_system: "international",
    fy_start_month: 4,
    week_start: "monday",
    gold_unit: "gram",
    cycle_start_day: 1,
  },
  AE: {
    country: "AE",
    name: "United Arab Emirates",
    currency: "AED",
    timezone: "Asia/Dubai",
    locale: "en-AE",
    date_format: "DD/MM/YYYY",
    time_format: "12h",
    number_system: "international",
    fy_start_month: 1,
    week_start: "monday",
    gold_unit: "gram",
    cycle_start_day: 1,
  },
} as const satisfies Record<string, CountryPreset>;

export type CountryCode = keyof typeof COUNTRY_PRESETS;
export const DEFAULT_COUNTRY: CountryCode = "IN";

export function getPreset(country?: string | null): CountryPreset {
  const key = (country ?? "").toUpperCase();
  return key in COUNTRY_PRESETS
    ? COUNTRY_PRESETS[key as CountryCode]
    : COUNTRY_PRESETS[DEFAULT_COUNTRY];
}

/** App-level defaults for settings that have no country preset. */
export const APP_DEFAULTS = {
  short_amounts: true,
  hide_amounts: false,
} as const;

/** Household-level settings (admin). Every field optional: unset falls through to the preset. */
export interface HouseholdSettings {
  country?: string | null;
  currency?: string | null;
  timezone?: string | null;
  locale?: string | null;
  fy_start_month?: number | null;
  week_start?: WeekStart | null;
  cycle_start_day?: number | null;
  gold_unit?: GoldUnit | null;
  date_format?: DateFormat | null;
  time_format?: TimeFormat | null;
  number_system?: NumberSystem | null;
}

/** Per-member preferences. Every field optional: unset falls through to the household. */
export interface MemberPreferences {
  date_format?: DateFormat | null;
  time_format?: TimeFormat | null;
  number_system?: NumberSystem | null;
  short_amounts?: boolean | null;
  hide_amounts?: boolean | null;
  locale?: string | null;
}

export interface ResolvedPrefs {
  country: string;
  currency: string;
  timezone: string;
  locale: string;
  date_format: DateFormat;
  time_format: TimeFormat;
  number_system: NumberSystem;
  fy_start_month: number;
  week_start: WeekStart;
  gold_unit: GoldUnit;
  cycle_start_day: number;
  short_amounts: boolean;
  hide_amounts: boolean;
}

/**
 * Resolution order (docs/SETTINGS.md): my preference -> household setting -> country preset -> app default.
 * `preset` defaults to the preset of the household's country.
 */
export function resolvePrefs(
  member?: MemberPreferences | null,
  household?: HouseholdSettings | null,
  preset?: CountryPreset | null,
): ResolvedPrefs {
  const p = preset ?? getPreset(household?.country);
  const m = member ?? {};
  const h = household ?? {};
  return {
    country: p.country,
    currency: h.currency ?? p.currency,
    timezone: h.timezone ?? p.timezone,
    locale: m.locale ?? h.locale ?? p.locale,
    date_format: m.date_format ?? h.date_format ?? p.date_format,
    time_format: m.time_format ?? h.time_format ?? p.time_format,
    number_system: m.number_system ?? h.number_system ?? p.number_system,
    fy_start_month: h.fy_start_month ?? p.fy_start_month,
    week_start: h.week_start ?? p.week_start,
    gold_unit: h.gold_unit ?? p.gold_unit,
    cycle_start_day: h.cycle_start_day ?? p.cycle_start_day,
    short_amounts: m.short_amounts ?? APP_DEFAULTS.short_amounts,
    hide_amounts: m.hide_amounts ?? APP_DEFAULTS.hide_amounts,
  };
}
