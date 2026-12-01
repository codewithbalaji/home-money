import type { QuickAddData, QuickAddInput, QuickAddSource } from "./types";

/**
 * MOCK DATA SOURCE — tests only (the app uses `api-source.ts`).
 * Nothing here is persisted; names are the example family from docs, not real people.
 */
const data: QuickAddData = {
  categories: [
    {
      id: "c-grocery",
      name: "Grocery",
      icon: "shopping-basket",
      color: "cat-food",
      kind: "expense",
    },
    { id: "c-snacks", name: "Snacks", icon: "coffee", color: "cat-food", kind: "expense" },
    { id: "c-petrol", name: "Petrol", icon: "fuel", color: "cat-transport", kind: "expense" },
    { id: "c-food", name: "Eating out", icon: "utensils", color: "cat-food", kind: "expense" },
    { id: "c-recharge", name: "Recharge", icon: "smartphone", color: "cat-home", kind: "expense" },
    { id: "c-auto", name: "Auto", icon: "car", color: "cat-transport", kind: "expense" },
    { id: "c-eb", name: "EB bill", icon: "zap", color: "cat-home", kind: "expense" },
    { id: "c-emi", name: "Loans & EMI", icon: "landmark", color: "cat-loans", kind: "expense" },
    {
      id: "c-school",
      name: "School fees",
      icon: "graduation-cap",
      color: "cat-education",
      kind: "expense",
    },
    {
      id: "c-shopping",
      name: "Shopping",
      icon: "shopping-bag",
      color: "cat-personal",
      kind: "expense",
    },
    { id: "c-health", name: "Medicine", icon: "heart-pulse", color: "cat-health", kind: "expense" },
    { id: "c-gift", name: "Gifts", icon: "gift", color: "cat-functions", kind: "expense" },
    { id: "c-salary", name: "Salary", icon: "banknote", color: "cat-gold", kind: "income" },
    { id: "c-other-in", name: "Other income", icon: "coins", color: "cat-other", kind: "income" },
  ],
  wallets: [
    { id: "w-mom-upi", name: "UPI", ownerName: "Mom" },
    { id: "w-mom-cash", name: "Cash", ownerName: "Mom" },
    { id: "w-dad-cash", name: "Cash", ownerName: "Dad" },
    { id: "w-priya-cash", name: "Cash", ownerName: "Priya" },
  ],
  members: [
    { id: "m-mom", name: "Mom" },
    { id: "m-dad", name: "Dad" },
    { id: "m-arun", name: "Arun" },
    { id: "m-priya", name: "Priya" },
  ],
  frequency: { "c-snacks": 21, "c-grocery": 14, "c-petrol": 9, "c-food": 6, "c-recharge": 3 },
  defaults: { memberId: "m-mom", walletId: "w-mom-upi" },
  requireNoteAboveMinor: null,
};

let counter = 0;

export const mockQuickAddSource: QuickAddSource = {
  async load() {
    return data;
  },
  async save(_input: QuickAddInput) {
    counter += 1;
    return { id: `mock-${counter}` };
  },
  async get(id: string) {
    return {
      id,
      kind: "expense" as const,
      amountMinor: 15000n,
      memberId: "m-mom",
      occurredOn: "2026-12-01",
      note: "Evening tea",
      categoryId: "c-snacks",
      walletId: "w-mom-upi",
      fromWalletId: null,
      toWalletId: null,
    };
  },
  async update() {},
  async remove() {},
  async restore() {},
};
