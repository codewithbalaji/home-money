import type { Enums, HomeMoneyClient, Household, MemberPreferencesRow } from "../supabase";
import { type HouseholdSettings, mapSettings } from "./context";
import { unwrap } from "./errors";
import { toDb } from "./money";

export interface HouseholdPatch {
  name?: string;
  countryCode?: string;
  /** Rejected with ApiError("currency_locked") once any transaction exists. */
  currencyCode?: string;
  timezone?: string;
  locale?: string;
  fyStartMonth?: number;
  weekStart?: number;
  cycleStartDay?: number;
}

/** Admin only. */
export async function updateHousehold(
  client: HomeMoneyClient,
  householdId: string,
  patch: HouseholdPatch,
): Promise<Household> {
  return unwrap(
    await client
      .from("households")
      .update({
        name: patch.name,
        country_code: patch.countryCode,
        currency_code: patch.currencyCode,
        timezone: patch.timezone,
        locale: patch.locale,
        fy_start_month: patch.fyStartMonth,
        week_start: patch.weekStart,
        cycle_start_day: patch.cycleStartDay,
      })
      .eq("id", householdId)
      .select("*")
      .single(),
  );
}

export interface HouseholdSettingsPatch {
  goldUnit?: Enums["gold_unit"];
  goldRate22kMinorPerG?: bigint | null;
  goldRate24kMinorPerG?: bigint | null;
  goldRateUpdatedOn?: string | null;
  personalSpendVisibility?: Enums["personal_spend_visibility"];
  requireNoteAboveMinor?: bigint | null;
  defaultReminderTime?: string;
}

/** Admin only. */
export async function updateHouseholdSettings(
  client: HomeMoneyClient,
  householdId: string,
  patch: HouseholdSettingsPatch,
): Promise<HouseholdSettings> {
  return mapSettings(
    unwrap(
      await client
        .from("household_settings")
        .update({
          gold_unit: patch.goldUnit,
          gold_rate_22k_minor_per_g: toDb(patch.goldRate22kMinorPerG),
          gold_rate_24k_minor_per_g: toDb(patch.goldRate24kMinorPerG),
          gold_rate_updated_on: patch.goldRateUpdatedOn,
          personal_spend_visibility: patch.personalSpendVisibility,
          require_note_above_minor: toDb(patch.requireNoteAboveMinor),
          default_reminder_time: patch.defaultReminderTime,
        })
        .eq("household_id", householdId)
        .select("*")
        .single(),
    ),
  );
}

export type MemberPreferencesPatch = Partial<
  Omit<MemberPreferencesRow, "member_id" | "household_id" | "created_at" | "updated_at">
>;

/** Each member edits only their own preferences (snake_case DB column names). */
export async function updateMyPreferences(
  client: HomeMoneyClient,
  memberId: string,
  patch: MemberPreferencesPatch,
): Promise<MemberPreferencesRow> {
  return unwrap(
    await client
      .from("member_preferences")
      .update(patch)
      .eq("member_id", memberId)
      .select("*")
      .single(),
  );
}
