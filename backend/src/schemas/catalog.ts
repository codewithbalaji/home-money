import { z } from "zod";
import { id, money, name } from "./common";

export const walletKind = z.enum(["cash", "bank", "card", "other"], "validation.enum.invalid");

/** `openingBalance` is a decimal string -> bigint minor (>= 0). */
export function makeWalletSchema(currency: string) {
  return z.object({
    name,
    kind: walletKind,
    memberId: id.nullish(),
    openingBalance: money(currency).default(0n),
    isArchived: z.boolean().optional(),
  });
}
export type WalletInput = z.output<ReturnType<typeof makeWalletSchema>>;

export const categoryGroupKey = z.enum(
  [
    "home",
    "food",
    "transport",
    "loans",
    "education",
    "personal",
    "health",
    "functions",
    "gold",
    "savings",
    "other",
  ],
  "validation.enum.invalid",
);

export const categoryInput = z.object({
  kind: z.enum(["income", "expense"], "validation.enum.invalid"),
  name,
  groupKey: categoryGroupKey,
  icon: z.string().min(1, "validation.icon.required").max(60, "validation.name.tooLong"),
  sortOrder: z.number().int().optional(),
  isArchived: z.boolean().optional(),
});
export type CategoryInput = z.output<typeof categoryInput>;
