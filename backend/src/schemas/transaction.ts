import { z } from "zod";
import { id, isoDate, money, note, paymentMethod } from "./common";

export const txnKind = z.enum(["income", "expense", "transfer"], "validation.enum.invalid");
export type TxnKind = z.infer<typeof txnKind>;

/**
 * Transaction input for a household currency. Mirrors DATA_MODEL constraints:
 * transfer <=> toWalletId (!= walletId) and no category; income/expense require a category.
 * `amount` accepts "149.50" and yields bigint minor units.
 */
export function makeTransactionSchema(currency: string) {
  return z
    .object({
      kind: txnKind,
      amount: money(currency, true),
      occurredOn: isoDate,
      walletId: id,
      toWalletId: id.nullish(),
      categoryId: id.nullish(),
      memberId: id.optional(),
      paymentMethod: paymentMethod.optional(),
      note: note.optional(),
      billId: id.nullish(),
      debtId: id.nullish(),
    })
    .superRefine((v, ctx) => {
      if (v.kind === "transfer") {
        if (!v.toWalletId) {
          ctx.addIssue({
            code: "custom",
            path: ["toWalletId"],
            message: "validation.transaction.toWalletRequired",
          });
        } else if (v.toWalletId === v.walletId) {
          ctx.addIssue({
            code: "custom",
            path: ["toWalletId"],
            message: "validation.transaction.sameWallet",
          });
        }
        if (v.categoryId) {
          ctx.addIssue({
            code: "custom",
            path: ["categoryId"],
            message: "validation.transaction.transferNoCategory",
          });
        }
      } else {
        if (!v.categoryId) {
          ctx.addIssue({
            code: "custom",
            path: ["categoryId"],
            message: "validation.category.required",
          });
        }
        if (v.toWalletId) {
          ctx.addIssue({
            code: "custom",
            path: ["toWalletId"],
            message: "validation.transaction.toWalletOnlyTransfer",
          });
        }
      }
    });
}
export type TransactionInput = z.output<ReturnType<typeof makeTransactionSchema>>;
export type TransactionFormValues = z.input<ReturnType<typeof makeTransactionSchema>>;
