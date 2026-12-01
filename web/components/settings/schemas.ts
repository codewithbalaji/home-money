import {
  categoryInput,
  makeHouseholdSettingsSchema,
  makeWalletSchema,
  memberPreferencesInput,
} from "@home-money/backend/schemas";
import { z } from "zod";

import { MEMBER_COLORS } from "./mappers";

const name40 = z
  .string("validation.name.required")
  .trim()
  .min(1, "validation.name.required")
  .max(40, "validation.name.tooLong");

export const profileForm = z.object({
  displayName: name40,
  avatarEmoji: z.string().max(16).nullish(),
  color: z.enum(
    MEMBER_COLORS.map((c) => c.token) as [string, ...string[]],
    "validation.enum.invalid",
  ),
});
export type ProfileForm = z.input<typeof profileForm>;

export const passwordForm = z
  .object({ password: z.string().min(8, "passwordShort"), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "passwordMismatch" });

export const preferencesPatch = memberPreferencesInput;
export type PreferencesPatch = z.input<typeof memberPreferencesInput>;

/** camelCase patch (zod) -> member_preferences column names. */
export function preferencesToRow(p: z.output<typeof memberPreferencesInput>) {
  const row: Record<string, unknown> = {};
  const map: Record<string, string> = {
    locale: "locale",
    dateFormat: "date_format",
    timeFormat: "time_format",
    numberSystem: "number_system",
    compactAmounts: "compact_amounts",
    theme: "theme",
    startScreen: "start_screen",
    defaultWalletId: "default_wallet_id",
    defaultPaymentMethod: "default_payment_method",
    hideAmounts: "hide_amounts",
    appLock: "app_lock",
    haptics: "haptics",
    notifyDailyNudge: "notify_daily_nudge",
    dailyNudgeTime: "daily_nudge_time",
    notifyBills: "notify_bills",
    notifyDebtDates: "notify_debt_dates",
    notifyMonthlySummary: "notify_monthly_summary",
    quietHoursStart: "quiet_hours_start",
    quietHoursEnd: "quiet_hours_end",
  };
  for (const [k, v] of Object.entries(p)) {
    const col = map[k];
    if (col && v !== undefined) row[col] = v;
  }
  return row;
}

/** "" and whitespace mean "not set" for optional money fields. */
export function blankToNull(v: unknown): unknown {
  return typeof v === "string" && v.trim() === "" ? null : v;
}

export function makeHouseholdForm(currency: string) {
  return makeHouseholdSettingsSchema(currency).extend({
    goldRate22kPerG: z.preprocess(
      blankToNull,
      makeHouseholdSettingsSchema(currency).shape.goldRate22kPerG,
    ),
    goldRate24kPerG: z.preprocess(
      blankToNull,
      makeHouseholdSettingsSchema(currency).shape.goldRate24kPerG,
    ),
    requireNoteAboveMinor: z.preprocess(
      blankToNull,
      makeHouseholdSettingsSchema(currency).shape.requireNoteAboveMinor,
    ),
  });
}
export type HouseholdFormInput = z.input<ReturnType<typeof makeHouseholdForm>>;

export const walletForm = (currency: string) => makeWalletSchema(currency);
export const categoryForm = categoryInput;
