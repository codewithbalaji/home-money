/**
 * Shared zod 4 building blocks. Error messages are i18n keys (see i18n/en/validation.json);
 * clients translate them. Field names are camelCase; the api layer maps to snake_case rows.
 */
import { z } from "zod";
import { parseIsoDate } from "../dates/dates";
import { toMinor } from "../money/money";

/** Lenient UUID (accepts any 8-4-4-4-12 hex id, e.g. seed ids). */
export const id = z.guid("validation.id.invalid");

export const isoDate = z.string("validation.date.required").refine((s) => {
  try {
    parseIsoDate(s);
    return true;
  } catch {
    return false;
  }
}, "validation.date.invalid");

export const note = z.string().max(200, "validation.note.tooLong");

export const name = z
  .string("validation.name.required")
  .trim()
  .min(1, "validation.name.required")
  .max(80, "validation.name.tooLong");

export const currencyCode = z.string().regex(/^[A-Z]{3}$/, "validation.currency.invalid");

/**
 * Money field: a user-entered decimal string (or number) -> bigint minor units via `toMinor`.
 * `positive` requires > 0, otherwise >= 0.
 */
export function money(currency: string, positive = false) {
  return z
    .union([z.string(), z.number()], "validation.amount.required")
    .transform((value, ctx): bigint => {
      let minor: bigint;
      try {
        minor = toMinor(value, currency);
      } catch {
        ctx.issues.push({ code: "custom", message: "validation.amount.invalid", input: value });
        return z.NEVER;
      }
      if (positive && minor <= 0n) {
        ctx.issues.push({ code: "custom", message: "validation.amount.positive", input: value });
        return z.NEVER;
      }
      return minor;
    });
}

export const bps = z
  .number("validation.rate.invalid")
  .int("validation.rate.invalid")
  .min(0, "validation.rate.invalid")
  .max(10_000_00, "validation.rate.invalid");

export const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "validation.time.invalid");

export const paymentMethod = z.enum(
  ["upi", "cash", "card", "bank_transfer", "other"],
  "validation.enum.invalid",
);
export type PaymentMethod = z.infer<typeof paymentMethod>;
