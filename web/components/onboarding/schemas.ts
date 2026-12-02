import { createHouseholdInput, inviteCode, walletKind } from "@home-money/backend/schemas";
import { z } from "zod";

/** Member display names are limited to 40 characters by the database. */
export const displayName = z
  .string("validation.name.required")
  .trim()
  .min(1, "validation.name.required")
  .max(40, "validation.name.tooLong");

export const createHouseholdForm = createHouseholdInput.extend({
  displayName,
  fyStartMonth: z
    .number()
    .int()
    .min(1, "validation.enum.invalid")
    .max(12, "validation.enum.invalid"),
  weekStart: z.number().int().min(0, "validation.enum.invalid").max(6, "validation.enum.invalid"),
});
export type CreateHouseholdForm = z.input<typeof createHouseholdForm>;

export const joinForm = z.object({ code: inviteCode, displayName });
export type JoinForm = z.input<typeof joinForm>;

export const walletRowsForm = z.array(
  z.object({
    id: z.string().optional(),
    name: z.string(),
    kind: walletKind,
    openingBalance: z.string(),
  }),
);
export type WalletRowInput = z.input<typeof walletRowsForm>[number];

export { normalizeCodeInput } from "./code";
