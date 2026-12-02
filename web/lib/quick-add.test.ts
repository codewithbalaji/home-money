import type { CategoryRecord } from "@home-money/backend/api";
import { describe, expect, it } from "vitest";

import {
  type FormState,
  initialState,
  orderCategories,
  parseForm,
  pickDefaultWallet,
  stateAfterAdd,
} from "./quick-add";

const W1 = "11111111-1111-1111-1111-111111111111";
const W2 = "22222222-2222-2222-2222-222222222222";
const C1 = "33333333-3333-3333-3333-333333333333";
const M1 = "44444444-4444-4444-4444-444444444444";

const base: FormState = {
  ...initialState({ memberId: M1, walletId: W1, paymentMethod: "upi", today: "2026-12-01" }),
  amount: "150",
  categoryId: C1,
};

const cat = (id: string, name: string, sortOrder: number, kind: "income" | "expense" = "expense") =>
  ({ id, name, sortOrder, kind }) as CategoryRecord;

describe("quick add form logic", () => {
  it("starts from the member's defaults", () => {
    const s = initialState({
      memberId: M1,
      walletId: W1,
      paymentMethod: "cash",
      today: "2026-12-01",
    });
    expect(s).toMatchObject({
      kind: "expense",
      walletId: W1,
      paymentMethod: "cash",
      occurredOn: "2026-12-01",
    });
  });

  it("parses an expense into minor units", () => {
    const r = parseForm(base, "INR");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.amount).toBe(15000n);
  });

  it("requires a category for expenses and a positive amount", () => {
    const r = parseForm({ ...base, categoryId: "", amount: "0" }, "INR");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.categoryId).toBe("validation.category.required");
      expect(r.errors.amount).toBe("validation.amount.positive");
    }
  });

  it("validates transfers: needs a different destination wallet, ignores category", () => {
    const t: FormState = { ...base, kind: "transfer", categoryId: C1 };
    const missing = parseForm(t, "INR");
    expect(missing.ok).toBe(false);
    if (!missing.ok)
      expect(missing.errors.toWalletId).toBe("validation.transaction.toWalletRequired");
    const same = parseForm({ ...t, toWalletId: W1 }, "INR");
    expect(same.ok).toBe(false);
    const ok = parseForm({ ...t, toWalletId: W2 }, "INR");
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.data.categoryId).toBeUndefined();
  });

  it("orders categories by usage, then by the household order", () => {
    const cats = [
      cat("a", "Alpha", 1),
      cat("b", "Beta", 2),
      cat("c", "Gamma", 3),
      cat("i", "Pay", 1, "income"),
    ];
    const usage = new Map([
      ["c", 9],
      ["b", 2],
    ]);
    expect(orderCategories(cats, usage, "expense").map((c) => c.id)).toEqual(["c", "b", "a"]);
    expect(orderCategories(cats, usage, "income").map((c) => c.id)).toEqual(["i"]);
  });

  it("keeps kind, wallet and date after Add another", () => {
    const s = stateAfterAdd({ ...base, note: "x", occurredOn: "2026-11-30" });
    expect(s).toMatchObject({
      amount: "",
      note: "",
      categoryId: "",
      walletId: W1,
      occurredOn: "2026-11-30",
    });
  });

  it("falls back to the first wallet when the preferred one is gone", () => {
    expect(pickDefaultWallet([{ id: W1 }, { id: W2 }], W2)).toBe(W2);
    expect(pickDefaultWallet([{ id: W1 }], "gone")).toBe(W1);
    expect(pickDefaultWallet([], null)).toBe("");
  });
});
