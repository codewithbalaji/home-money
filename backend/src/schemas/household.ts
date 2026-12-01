import { z } from "zod";
import { currencyCode, id, money, name, time } from "./common";

const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // A-Z minus I,L,O + 2-9 (no 0,1)
export const INVITE_CODE_LENGTH = 6;

/** Normalizes (trim + uppercase) then validates a 6-char code from the unambiguous alphabet. */
export const inviteCode = z
  .string("validation.inviteCode.required")
  .transform((s) => s.trim().toUpperCase())
  .pipe(
    z
      .string()
      .length(INVITE_CODE_LENGTH, "validation.inviteCode.invalid")
      .regex(new RegExp(`^[${INVITE_ALPHABET}]+$`), "validation.inviteCode.invalid"),
  );

export const joinHouseholdInput = z.object({ code: inviteCode });
export type JoinHouseholdInput = z.output<typeof joinHouseholdInput>;

export const createHouseholdInput = z.object({
  name,
  displayName: name,
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/, "validation.country.invalid")
    .default("IN"),
  currencyCode: currencyCode.default("INR"),
  timezone: z.string().min(1, "validation.timezone.invalid").default("Asia/Kolkata"),
  locale: z.string().min(2, "validation.locale.invalid").default("en-IN"),
});
export type CreateHouseholdInput = z.output<typeof createHouseholdInput>;

const weekday = z
  .number()
  .int()
  .min(0, "validation.enum.invalid")
  .max(6, "validation.enum.invalid");

export const householdSettingsInput = z.object({
  name: name.optional(),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/, "validation.country.invalid")
    .optional(),
  currencyCode: currencyCode.optional(),
  timezone: z.string().min(1, "validation.timezone.invalid").optional(),
  locale: z.string().min(2, "validation.locale.invalid").optional(),
  fyStartMonth: z
    .number()
    .int()
    .min(1, "validation.enum.invalid")
    .max(12, "validation.enum.invalid")
    .optional(),
  weekStart: weekday.optional(),
  cycleStartDay: z
    .number()
    .int()
    .min(1, "validation.cycleDay.invalid")
    .max(28, "validation.cycleDay.invalid")
    .optional(),
  goldUnit: z.enum(["gram", "sovereign", "tola"], "validation.enum.invalid").optional(),
  goldRate22kPerG: z.union([z.string(), z.number()]).nullish(),
  goldRate24kPerG: z.union([z.string(), z.number()]).nullish(),
  personalSpendVisibility: z
    .enum(["everyone", "admins", "self"], "validation.enum.invalid")
    .optional(),
  requireNoteAboveMinor: z.union([z.string(), z.number()]).nullish(),
  defaultReminderTime: time.optional(),
});
export type HouseholdSettingsInput = z.output<typeof householdSettingsInput>;

/** Variant that parses the money-valued settings (gold rates, note threshold) to bigint minor. */
export function makeHouseholdSettingsSchema(currency: string) {
  const optMoney = money(currency).nullish();
  return householdSettingsInput
    .omit({ goldRate22kPerG: true, goldRate24kPerG: true, requireNoteAboveMinor: true })
    .extend({
      goldRate22kPerG: optMoney,
      goldRate24kPerG: optMoney,
      requireNoteAboveMinor: optMoney,
    });
}

export const memberPreferencesInput = z.object({
  locale: z.string().min(2, "validation.locale.invalid").nullish(),
  dateFormat: z
    .enum(["DMY_SLASH", "DMY_DASH", "D_MON_Y", "MDY_SLASH", "YMD_ISO"], "validation.enum.invalid")
    .optional(),
  timeFormat: z.enum(["h12", "h24"], "validation.enum.invalid").optional(),
  numberSystem: z.enum(["indian", "international"], "validation.enum.invalid").optional(),
  compactAmounts: z.boolean().optional(),
  theme: z.enum(["system", "light", "dark"], "validation.enum.invalid").optional(),
  startScreen: z.enum(["home", "add", "history"], "validation.enum.invalid").optional(),
  defaultWalletId: id.nullish(),
  defaultPaymentMethod: z
    .enum(["upi", "cash", "card", "bank_transfer", "other"], "validation.enum.invalid")
    .optional(),
  hideAmounts: z.boolean().optional(),
  appLock: z.enum(["none", "biometric", "pin"], "validation.enum.invalid").optional(),
  haptics: z.boolean().optional(),
  notifyDailyNudge: z.boolean().optional(),
  dailyNudgeTime: time.nullish(),
  notifyBills: z.boolean().optional(),
  notifyDebtDates: z.boolean().optional(),
  notifyMonthlySummary: z.boolean().optional(),
  quietHoursStart: time.nullish(),
  quietHoursEnd: time.nullish(),
});
export type MemberPreferencesInput = z.output<typeof memberPreferencesInput>;
