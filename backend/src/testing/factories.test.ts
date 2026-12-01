import { describe, expect, it } from "vitest";
import {
  categoryInput,
  makeAssetSchema,
  makeBalanceCheckSchema,
  makeBillSchema,
  makeBudgetSchema,
  makeDebtPaymentSchema,
  makeDebtSchema,
  makeGoalSchema,
  makeTransactionSchema,
  makeWalletSchema,
} from "../schemas";
import * as f from "./factories";

const C = "INR";
const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

describe("factories", () => {
  it("are deterministic per seed", () => {
    expect(f.makeTransaction(new f.Rng(7))).toEqual(f.makeTransaction(new f.Rng(7)));
    expect(f.makeTransaction(new f.Rng(7))).not.toEqual(f.makeTransaction(new f.Rng(8)));
  });
  it("produce schema-valid objects for many seeds", () => {
    for (const s of seeds) {
      const r = () => new f.Rng(s);
      expect(makeTransactionSchema(C).safeParse(f.makeTransaction(r())).success).toBe(true);
      expect(makeTransactionSchema(C).safeParse(f.makeTransfer(r())).success).toBe(true);
      expect(makeWalletSchema(C).safeParse(f.makeWallet(r())).success).toBe(true);
      expect(categoryInput.safeParse(f.makeCategory(r())).success).toBe(true);
      expect(makeBillSchema(C).safeParse(f.makeBill(r())).success).toBe(true);
      expect(makeDebtSchema(C).safeParse(f.makeDebt(r())).success).toBe(true);
      expect(makeDebtPaymentSchema(C).safeParse(f.makeDebtPayment(r())).success).toBe(true);
      expect(makeAssetSchema(C).safeParse(f.makeAsset(r())).success).toBe(true);
      expect(makeAssetSchema(C).safeParse(f.makeGoldAsset(r())).success).toBe(true);
      expect(makeBudgetSchema(C).safeParse(f.makeBudget(r())).success).toBe(true);
      expect(makeGoalSchema(C).safeParse(f.makeGoal(r())).success).toBe(true);
      expect(makeBalanceCheckSchema(C).safeParse(f.makeBalanceCheck(r())).success).toBe(true);
    }
  });
  it("applies overrides", () => {
    expect(f.makeTransaction(new f.Rng(1), { note: "x" }).note).toBe("x");
  });
});
