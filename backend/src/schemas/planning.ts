/** Phase 2/3 input schemas: bills, debts, assets, budgets, goals, balance checks. */
import { z } from "zod";
import { parseIsoDate } from "../dates/dates";
import { bps, id, isoDate, money, name, note, paymentMethod } from "./common";

export const billFrequency = z.enum(
  ["monthly", "bimonthly", "quarterly", "yearly", "once"],
  "validation.enum.invalid",
);

export function makeBillSchema(currency: string) {
  return z.object({
    name,
    categoryId: id,
    amount: money(currency),
    isAmountVariable: z.boolean().default(false),
    frequency: billFrequency,
    dueDay: z
      .number("validation.dueDay.invalid")
      .int("validation.dueDay.invalid")
      .min(1, "validation.dueDay.invalid")
      .max(31, "validation.dueDay.invalid"),
    nextDueOn: isoDate,
    defaultWalletId: id.nullish(),
    debtId: id.nullish(),
    remindDaysBefore: z
      .number()
      .int()
      .min(0, "validation.remind.invalid")
      .max(30, "validation.remind.invalid")
      .default(3),
    isActive: z.boolean().default(true),
  });
}
export type BillInput = z.output<ReturnType<typeof makeBillSchema>>;

export const debtKind = z.enum(
  ["home_loan", "gold_loan", "personal_loan", "emi", "friend", "other"],
  "validation.enum.invalid",
);

export function makeDebtSchema(currency: string) {
  return z.object({
    kind: debtKind,
    name,
    lender: z.string().max(80, "validation.name.tooLong").optional(),
    principal: money(currency, true),
    outstanding: money(currency).optional(),
    interestRateBps: bps.nullish(),
    emi: money(currency).nullish(),
    tenureMonths: z
      .number()
      .int()
      .min(1, "validation.tenure.invalid")
      .max(1200, "validation.tenure.invalid")
      .nullish(),
    startOn: isoDate,
    dueOn: isoDate.nullish(),
    auctionOn: isoDate.nullish(),
    pledgedAssetId: id.nullish(),
    status: z.enum(["active", "closed"], "validation.enum.invalid").default("active"),
  });
}
export type DebtInput = z.output<ReturnType<typeof makeDebtSchema>>;

/** A loan/EMI payment: principal + interest must sum to the amount. */
export function makeDebtPaymentSchema(currency: string) {
  return z
    .object({
      debtId: id,
      walletId: id,
      memberId: id.optional(),
      occurredOn: isoDate,
      amount: money(currency, true),
      principal: money(currency),
      interest: money(currency),
      paymentMethod: paymentMethod.optional(),
      note: note.optional(),
    })
    .superRefine((v, ctx) => {
      if (v.principal + v.interest !== v.amount) {
        ctx.addIssue({
          code: "custom",
          path: ["principal"],
          message: "validation.debtPayment.splitMismatch",
        });
      }
    });
}
export type DebtPaymentInput = z.output<ReturnType<typeof makeDebtPaymentSchema>>;

export const assetKind = z.enum(
  ["property", "gold", "savings", "investment", "vehicle", "other"],
  "validation.enum.invalid",
);
const grams = z
  .string("validation.grams.invalid")
  .regex(/^\d{1,5}(\.\d{1,3})?$/, "validation.grams.invalid");

export function makeAssetSchema(currency: string) {
  return z
    .object({
      kind: assetKind,
      name,
      value: money(currency).optional(),
      goldGrams: grams.nullish(),
      goldPurity: z.union([z.literal(22), z.literal(24)], "validation.purity.invalid").nullish(),
      status: z.enum(["held", "pledged", "sold"], "validation.enum.invalid").default("held"),
      rentCategoryId: id.nullish(),
      valuedOn: isoDate,
    })
    .superRefine((v, ctx) => {
      if (v.kind === "gold") {
        if (!v.goldGrams)
          ctx.addIssue({
            code: "custom",
            path: ["goldGrams"],
            message: "validation.grams.required",
          });
        if (!v.goldPurity)
          ctx.addIssue({
            code: "custom",
            path: ["goldPurity"],
            message: "validation.purity.required",
          });
      } else if (v.value === undefined) {
        ctx.addIssue({ code: "custom", path: ["value"], message: "validation.amount.required" });
      }
    });
}
export type AssetInput = z.output<ReturnType<typeof makeAssetSchema>>;

export function makeBudgetSchema(currency: string) {
  return z.object({
    categoryId: id,
    /** First day of the month, `YYYY-MM-01`. */
    month: isoDate.refine((s) => parseIsoDate(s).d === 1, "validation.month.firstDay"),
    limit: money(currency, true),
  });
}
export type BudgetInput = z.output<ReturnType<typeof makeBudgetSchema>>;

export function makeGoalSchema(currency: string) {
  return z.object({
    name,
    target: money(currency, true),
    targetOn: isoDate.nullish(),
    debtId: id.nullish(),
    saved: money(currency).default(0n),
    status: z.enum(["active", "achieved", "archived"], "validation.enum.invalid").default("active"),
  });
}
export type GoalInput = z.output<ReturnType<typeof makeGoalSchema>>;

export function makeBalanceCheckSchema(currency: string) {
  return z.object({
    walletId: id,
    checkedOn: isoDate,
    actual: money(currency),
    /** `adjusted` creates an "Unlogged spend" transaction for the gap. */
    resolution: z.enum(["none", "adjusted"], "validation.enum.invalid").default("none"),
  });
}
export type BalanceCheckInput = z.output<ReturnType<typeof makeBalanceCheckSchema>>;
