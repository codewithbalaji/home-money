import { describe, expect, it } from "vitest";
import { en } from "../i18n";
import {
  makeAsset,
  makeBalanceCheck,
  makeBill,
  makeBudget,
  makeDebt,
  makeDebtPayment,
  makeGoal,
  makeGoldAsset,
  makeTransaction,
  makeTransfer,
  makeWallet,
  Rng,
} from "../testing/factories";
import {
  categoryInput,
  createHouseholdInput,
  householdSettingsInput,
  inviteCode,
  joinHouseholdInput,
  makeAssetSchema,
  makeBalanceCheckSchema,
  makeBillSchema,
  makeBudgetSchema,
  makeDebtPaymentSchema,
  makeDebtSchema,
  makeGoalSchema,
  makeHouseholdSettingsSchema,
  makeTransactionSchema,
  makeWalletSchema,
  memberPreferencesInput,
} from "./index";

const rng = () => new Rng(42);
const tx = makeTransactionSchema("INR");
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe("transactionInput", () => {
  it("parses amount to bigint minor", () => {
    const r = tx.safeParse(makeTransaction(rng(), { amount: "149.50" }));
    expect(r.success && r.data.amount).toBe(14950n);
  });
  it("rejects bad amounts with i18n keys", () => {
    expect(messages(tx.safeParse(makeTransaction(rng(), { amount: "abc" })))).toContain(
      "validation.amount.invalid",
    );
    expect(messages(tx.safeParse(makeTransaction(rng(), { amount: "0" })))).toContain(
      "validation.amount.positive",
    );
    expect(messages(tx.safeParse(makeTransaction(rng(), { amount: "1.234" })))).toContain(
      "validation.amount.invalid",
    );
    expect(tx.safeParse(makeTransaction(rng(), { amount: 25 })).success).toBe(true);
    expect(messages(tx.safeParse({}))).toContain("validation.amount.required");
  });
  it("requires a category for income/expense", () => {
    expect(messages(tx.safeParse(makeTransaction(rng(), { categoryId: null })))).toContain(
      "validation.category.required",
    );
    expect(
      messages(tx.safeParse(makeTransaction(rng(), { kind: "income", categoryId: undefined }))),
    ).toContain("validation.category.required");
  });
  it("rejects toWalletId on non-transfers", () => {
    expect(messages(tx.safeParse(makeTransaction(rng(), { toWalletId: rng().uuid() })))).toContain(
      "validation.transaction.toWalletOnlyTransfer",
    );
  });
  it("validates transfers", () => {
    expect(tx.safeParse(makeTransfer(rng())).success).toBe(true);
    expect(messages(tx.safeParse(makeTransfer(rng(), { toWalletId: null })))).toContain(
      "validation.transaction.toWalletRequired",
    );
    const same = makeTransfer(rng());
    expect(messages(tx.safeParse({ ...same, toWalletId: same.walletId }))).toContain(
      "validation.transaction.sameWallet",
    );
    expect(messages(tx.safeParse(makeTransfer(rng(), { categoryId: rng().uuid() })))).toContain(
      "validation.transaction.transferNoCategory",
    );
  });
  it("limits note and validates dates and ids", () => {
    expect(messages(tx.safeParse(makeTransaction(rng(), { note: "x".repeat(201) })))).toContain(
      "validation.note.tooLong",
    );
    expect(tx.safeParse(makeTransaction(rng(), { note: "x".repeat(200) })).success).toBe(true);
    expect(messages(tx.safeParse(makeTransaction(rng(), { occurredOn: "2026-02-30" })))).toContain(
      "validation.date.invalid",
    );
    expect(messages(tx.safeParse(makeTransaction(rng(), { occurredOn: "nope" })))).toContain(
      "validation.date.invalid",
    );
    expect(messages(tx.safeParse(makeTransaction(rng(), { walletId: "x" })))).toContain(
      "validation.id.invalid",
    );
  });
  it("respects currency decimals", () => {
    const jpy = makeTransactionSchema("JPY");
    const r = jpy.safeParse(makeTransaction(rng(), { amount: "500" }));
    expect(r.success && r.data.amount).toBe(500n);
  });
  it("every error message exists in the en catalog", () => {
    const bad = tx.safeParse({ kind: "transfer", amount: "x", occurredOn: "z", walletId: "1" });
    for (const m of messages(bad)) {
      const [, ...path] = m.split(".");
      let node: unknown = en.validation;
      for (const p of path) node = (node as Record<string, unknown>)[p];
      expect(typeof node, m).toBe("string");
    }
  });
});

describe("invite codes", () => {
  it("normalizes to uppercase", () => {
    expect(joinHouseholdInput.parse({ code: " ab3k9z " }).code).toBe("AB3K9Z");
    expect(inviteCode.parse("hjkmnp")).toBe("HJKMNP");
  });
  it("rejects ambiguous characters and wrong length", () => {
    for (const c of [
      "ABCDE0",
      "ABCDE1",
      "ABCDEO",
      "ABCDEI",
      "ABCDEL",
      "ABCDE",
      "ABCDEFG",
      "ABC-EF",
    ]) {
      expect(messages(inviteCode.safeParse(c))).toContain("validation.inviteCode.invalid");
    }
    expect(messages(inviteCode.safeParse(undefined))).toContain("validation.inviteCode.required");
  });
});

describe("household + preferences", () => {
  it("applies create defaults", () => {
    const r = createHouseholdInput.parse({ name: "Example Family", displayName: "Lakshmi" });
    expect(r).toMatchObject({
      countryCode: "IN",
      currencyCode: "INR",
      timezone: "Asia/Kolkata",
      locale: "en-IN",
    });
    expect(messages(createHouseholdInput.safeParse({ name: "", displayName: "x" }))).toContain(
      "validation.name.required",
    );
  });
  it("validates settings", () => {
    expect(
      householdSettingsInput.safeParse({
        cycleStartDay: 28,
        fyStartMonth: 4,
        goldUnit: "tola",
        defaultReminderTime: "21:00",
      }).success,
    ).toBe(true);
    expect(householdSettingsInput.safeParse({ cycleStartDay: 29 }).success).toBe(false);
    expect(householdSettingsInput.safeParse({ fyStartMonth: 13 }).success).toBe(false);
    expect(householdSettingsInput.safeParse({ personalSpendVisibility: "nobody" }).success).toBe(
      false,
    );
    expect(householdSettingsInput.safeParse({ defaultReminderTime: "25:00" }).success).toBe(false);
    const r = makeHouseholdSettingsSchema("INR").parse({
      goldRate22kPerG: "6500.50",
      requireNoteAboveMinor: null,
    });
    expect(r.goldRate22kPerG).toBe(650050n);
    expect(r.requireNoteAboveMinor).toBeNull();
  });
  it("validates preferences with exact enum values", () => {
    expect(
      memberPreferencesInput.safeParse({
        dateFormat: "DMY_SLASH",
        timeFormat: "h12",
        numberSystem: "indian",
        theme: "dark",
        startScreen: "add",
        appLock: "pin",
        dailyNudgeTime: null,
      }).success,
    ).toBe(true);
    expect(memberPreferencesInput.safeParse({ dateFormat: "DD/MM/YYYY" }).success).toBe(false);
    expect(memberPreferencesInput.safeParse({ timeFormat: "12h" }).success).toBe(false);
  });
});

describe("catalog schemas", () => {
  it("wallet defaults opening balance to 0", () => {
    const w = makeWalletSchema("INR");
    const { openingBalance: _o, ...rest } = makeWallet(rng());
    const r = w.safeParse(rest);
    expect(r.success && r.data.openingBalance).toBe(0n);
    expect(w.safeParse({ ...rest, kind: "upi" }).success).toBe(false);
    expect(w.safeParse({ ...rest, openingBalance: "-5" }).success).toBe(false);
  });
  it("category", () => {
    expect(
      categoryInput.safeParse({ kind: "expense", name: "Food", groupKey: "food", icon: "x" })
        .success,
    ).toBe(true);
    expect(
      categoryInput.safeParse({ kind: "expense", name: "Food", groupKey: "nope", icon: "x" })
        .success,
    ).toBe(false);
  });
});

describe("planning schemas", () => {
  it("bill", () => {
    const s = makeBillSchema("INR");
    expect(s.parse(makeBill(rng()))).toMatchObject({ remindDaysBefore: 3, isActive: true });
    expect(s.safeParse(makeBill(rng(), { dueDay: 32 })).success).toBe(false);
    expect(s.safeParse(makeBill(rng(), { frequency: "weekly" as "monthly" })).success).toBe(false);
  });
  it("debt", () => {
    const s = makeDebtSchema("INR");
    expect(s.parse(makeDebt(rng())).status).toBe("active");
    expect(s.safeParse(makeDebt(rng(), { principal: "0" })).success).toBe(false);
    expect(s.safeParse(makeDebt(rng(), { interestRateBps: 1.5 })).success).toBe(false);
  });
  it("debt payment split must equal amount", () => {
    const s = makeDebtPaymentSchema("INR");
    expect(s.safeParse(makeDebtPayment(rng())).success).toBe(true);
    const bad = s.safeParse(makeDebtPayment(rng(), { amount: "1" }));
    expect(messages(bad)).toContain("validation.debtPayment.splitMismatch");
    expect(
      s.safeParse(makeDebtPayment(rng(), { amount: "100", principal: "100.00", interest: "0" }))
        .success,
    ).toBe(true);
  });
  it("asset: gold needs grams and purity, others need value", () => {
    const s = makeAssetSchema("INR");
    expect(s.safeParse(makeGoldAsset(rng())).success).toBe(true);
    const g = s.safeParse(makeGoldAsset(rng(), { goldGrams: undefined, goldPurity: undefined }));
    expect(messages(g)).toEqual(
      expect.arrayContaining(["validation.grams.required", "validation.purity.required"]),
    );
    expect(messages(s.safeParse(makeGoldAsset(rng(), { goldGrams: "1.2345" })))).toContain(
      "validation.grams.invalid",
    );
    expect(messages(s.safeParse(makeGoldAsset(rng(), { goldPurity: 18 as 22 })))).toContain(
      "validation.purity.invalid",
    );
    expect(messages(s.safeParse(makeAsset(rng(), { value: undefined })))).toContain(
      "validation.amount.required",
    );
    expect(s.parse(makeAsset(rng())).status).toBe("held");
  });
  it("budget month must be the first", () => {
    const s = makeBudgetSchema("INR");
    expect(s.safeParse(makeBudget(rng())).success).toBe(true);
    expect(messages(s.safeParse(makeBudget(rng(), { month: "2026-05-15" })))).toContain(
      "validation.month.firstDay",
    );
  });
  it("goal and balance check", () => {
    expect(makeGoalSchema("INR").parse(makeGoal(rng()))).toMatchObject({
      saved: 0n,
      status: "active",
    });
    expect(makeBalanceCheckSchema("INR").parse(makeBalanceCheck(rng())).resolution).toBe("none");
  });
});
