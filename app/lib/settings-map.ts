import type { MyContext } from "@home-money/backend/api";
import type {
  DateFormat,
  HouseholdSettings,
  MemberPreferences,
  WeekStart,
} from "@home-money/backend/locale";
import type { PaymentMethod } from "@home-money/backend/supabase";
import type { ThemePreference } from "./theme-provider";

const DATE_FORMATS: Record<string, DateFormat> = {
  DMY_SLASH: "DD/MM/YYYY",
  DMY_DASH: "DD-MM-YYYY",
  D_MON_Y: "D MMM YYYY",
  MDY_SLASH: "MM/DD/YYYY",
  YMD_ISO: "YYYY-MM-DD",
};
const WEEK_START: Record<number, WeekStart> = { 0: "sunday", 1: "monday", 6: "saturday" };

/** What the screens need beyond formatting prefs: who I am and my Quick Add defaults. */
export interface MeSettings {
  memberId: string | null;
  householdId: string | null;
  displayName: string | null;
  haptics: boolean;
  defaultWalletId: string | null;
  paymentMethod: PaymentMethod;
  /** Notes are mandatory at or above this amount (household setting); null = never. */
  requireNoteAboveMinor: bigint | null;
}

export const DEFAULT_ME: MeSettings = {
  memberId: null,
  householdId: null,
  displayName: null,
  haptics: true,
  defaultWalletId: null,
  paymentMethod: "upi",
  requireNoteAboveMinor: null,
};

export interface MappedContext {
  member: MemberPreferences | null;
  household: HouseholdSettings | null;
  me: MeSettings;
  theme: ThemePreference;
}

/** DB enums/columns -> the locale package's resolved-prefs inputs. */
export function mapContext(ctx: MyContext | null | undefined): MappedContext {
  if (!ctx) return { member: null, household: null, me: DEFAULT_ME, theme: "system" };
  const p = ctx.preferences;
  const h = ctx.household;
  return {
    household: {
      country: h.country_code,
      currency: h.currency_code,
      timezone: h.timezone,
      locale: h.locale,
      fy_start_month: h.fy_start_month,
      week_start: WEEK_START[h.week_start] ?? null,
      cycle_start_day: h.cycle_start_day,
      gold_unit: ctx.settings.gold_unit,
    },
    member: p && {
      date_format: p.date_format ? (DATE_FORMATS[p.date_format] ?? null) : null,
      time_format: p.time_format === "h12" ? "12h" : p.time_format === "h24" ? "24h" : null,
      number_system: p.number_system,
      short_amounts: p.compact_amounts,
      hide_amounts: p.hide_amounts,
      locale: p.locale,
    },
    me: {
      memberId: ctx.member.id,
      householdId: h.id,
      displayName: ctx.member.display_name,
      haptics: p?.haptics ?? true,
      defaultWalletId: p?.default_wallet_id ?? null,
      paymentMethod: p?.default_payment_method ?? "upi",
      requireNoteAboveMinor: ctx.settings.require_note_above_minor,
    },
    theme: p?.theme ?? "system",
  };
}
