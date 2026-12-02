import type { CreateHouseholdInput } from "@home-money/backend/api";
import {
  COUNTRY_PRESETS,
  type CountryCode,
  type CountryPreset,
  getPreset,
  type WeekStart,
} from "@home-money/backend/locale";

/** Unambiguous alphabet used by `create_invite` (no 0/O, 1/I/L). */
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 6;

/** Uppercase, strip spaces/dashes and any character outside the alphabet, cap at 6. */
export function normalizeInviteCode(raw: string): string {
  let out = "";
  for (const ch of raw.toUpperCase()) {
    if (INVITE_ALPHABET.includes(ch)) out += ch;
  }
  return out.slice(0, INVITE_CODE_LENGTH);
}

export function isCompleteInviteCode(code: string): boolean {
  return code.length === INVITE_CODE_LENGTH && [...code].every((c) => INVITE_ALPHABET.includes(c));
}

/** "ABC234" -> "ABC 234" for reading aloud / sharing. */
export function formatInviteCode(code: string): string {
  return code.length === INVITE_CODE_LENGTH ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

const INVITE_ERRORS: Record<string, string> = {
  invalid_invite_code: "mobileOnboarding.errors.invalidInviteCode",
  invite_expired: "mobileOnboarding.errors.inviteExpired",
  invite_used: "mobileOnboarding.errors.inviteUsed",
  already_in_household: "mobileOnboarding.errors.alreadyInHousehold",
  not_authenticated: "mobileOnboarding.errors.notAuthenticated",
};

/** i18n key for an API error code (anything unknown -> generic). */
export function onboardingErrorKey(error: unknown): string {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  return INVITE_ERRORS[code] ?? "mobileOnboarding.errors.generic";
}

export const COUNTRY_LIST: CountryPreset[] = Object.values(COUNTRY_PRESETS);

/** DB `week_start`: 0 = Sunday .. 6 = Saturday. */
export const WEEK_START_NUMBER: Record<WeekStart, number> = { sunday: 0, monday: 1, saturday: 6 };

export function weekStartFromNumber(n: number): WeekStart {
  return n === 0 ? "sunday" : n === 6 ? "saturday" : "monday";
}

export interface HouseholdDraft {
  country: string;
  currency: string;
  timezone: string;
  locale: string;
  fyStartMonth: number;
  weekStart: WeekStart;
}

/** Everything a country preset prefills. Unknown country falls back to the default preset. */
export function draftFromCountry(country: string): HouseholdDraft {
  const p = getPreset(country);
  return {
    country: p.country,
    currency: p.currency,
    timezone: p.timezone,
    locale: p.locale,
    fyStartMonth: p.fy_start_month,
    weekStart: p.week_start,
  };
}

export function toCreateInput(
  draft: HouseholdDraft,
  name: string,
  displayName: string,
): CreateHouseholdInput {
  return {
    name: name.trim(),
    countryCode: draft.country,
    currencyCode: draft.currency,
    timezone: draft.timezone,
    locale: draft.locale,
    fyStartMonth: draft.fyStartMonth,
    weekStart: WEEK_START_NUMBER[draft.weekStart],
    displayName: displayName.trim(),
  };
}

export type { CountryCode };

/** Name to prefill: Google/full name metadata, else the part of the email before "@". */
export function defaultDisplayName(
  user?: { email?: string | undefined; user_metadata?: Record<string, unknown> } | null,
): string {
  const meta = user?.user_metadata;
  const full = meta && (meta.full_name ?? meta.name);
  if (typeof full === "string" && full.trim()) return full.trim();
  const local = user?.email?.split("@")[0] ?? "";
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : "";
}
