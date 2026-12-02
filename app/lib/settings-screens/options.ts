import type { Enums } from "@home-money/backend/supabase";

export type DateFormatDb = Enums["date_format"];
export type TimeFormatDb = Enums["time_format"];

/** Display examples for 1 Dec 2026 (spec: docs/SETTINGS.md §3). Not locale defaults, just labels. */
export const DATE_FORMAT_OPTIONS: { value: DateFormatDb; example: string }[] = [
  { value: "DMY_SLASH", example: "01/12/2026" },
  { value: "DMY_DASH", example: "01-12-2026" },
  { value: "D_MON_Y", example: "1 Dec 2026" },
  { value: "MDY_SLASH", example: "12/01/2026" },
  { value: "YMD_ISO", example: "2026-12-01" },
];

export const TIME_FORMAT_OPTIONS: { value: TimeFormatDb; example: string }[] = [
  { value: "h12", example: "9:00 PM" },
  { value: "h24", example: "21:00" },
];

export const PAYMENT_METHODS: Enums["payment_method"][] = ["upi", "cash", "card", "bank_transfer"];
export const THEMES: Enums["theme"][] = ["system", "light", "dark"];
export const START_SCREENS: Enums["start_screen"][] = ["home", "add", "history"];
export const NUMBER_SYSTEMS: Enums["number_system"][] = ["indian", "international"];
export const WALLET_KINDS: Enums["wallet_kind"][] = ["cash", "bank", "card", "other"];
export const GOLD_UNITS: Enums["gold_unit"][] = ["gram", "sovereign", "tola"];
export const VISIBILITY: Enums["personal_spend_visibility"][] = ["everyone", "admins", "self"];

/** Curated category icon names; each must resolve in lib/icons.ts (checked by a test). */
export const CATEGORY_ICON_NAMES = [
  "banknote",
  "car",
  "coffee",
  "coins",
  "fuel",
  "gift",
  "graduation-cap",
  "heart-pulse",
  "house",
  "landmark",
  "shopping-bag",
  "shopping-basket",
  "smartphone",
  "utensils",
  "wallet",
  "zap",
] as const;

/** Postgres `time` ("21:00:00") -> minutes since midnight; null when unset. */
export function timeToMinutes(t: string | null | undefined): number | null {
  if (!t) return null;
  const [h, m] = t.split(":");
  const hh = Number(h);
  const mm = Number(m);
  return Number.isFinite(hh) && Number.isFinite(mm) ? hh * 60 + mm : null;
}

export function minutesToTime(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
}

/** "21:00:00" -> "9:00 PM" / "21:00" per the member's time format. */
export function displayTime(t: string | null | undefined, format: "12h" | "24h"): string {
  const min = timeToMinutes(t);
  if (min === null) return "";
  const h = Math.floor(min / 60);
  const m = String(min % 60).padStart(2, "0");
  if (format === "24h") return `${String(h).padStart(2, "0")}:${m}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** IANA zones (Hermes supports Intl.supportedValuesOf on recent builds; else a small fallback). */
export function listTimezones(extra: string[] = []): string[] {
  let zones: string[] = [];
  try {
    const sv = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] })
      .supportedValuesOf;
    zones = sv ? sv("timeZone") : [];
  } catch {
    zones = [];
  }
  return [...new Set([...extra, ...zones])].sort();
}

/** Member colour tokens (same set the database assigns on join). */
export const MEMBER_COLORS = [
  "cat-home",
  "cat-food",
  "cat-personal",
  "cat-transport",
  "cat-health",
  "cat-gold",
  "cat-education",
  "cat-functions",
] as const;
