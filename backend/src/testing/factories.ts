/**
 * Deterministic fake-data factories for tests (Example Family only, no real data).
 * Every factory takes a `Rng` (seeded) and optional overrides, and returns **form-style input**
 * (decimal strings for money) that is valid for the matching `make*Schema("INR")`.
 */
import type { z } from "zod";
import type {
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

/** mulberry32: tiny seeded PRNG, identical on every JS engine. */
export class Rng {
  private state: number;
  constructor(seed = 1) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  pick<T>(items: readonly T[]): T {
    return items[this.int(0, items.length - 1)] as T;
  }
  /** Deterministic v4-shaped uuid. */
  uuid(): string {
    const h = (n: number) =>
      Array.from({ length: n }, () => "0123456789abcdef"[this.int(0, 15)]).join("");
    return `${h(8)}-${h(4)}-4${h(3)}-${"89ab"[this.int(0, 3)]}${h(3)}-${h(12)}`;
  }
}

export const EXAMPLE_MEMBERS = ["Lakshmi", "Ravi", "Arun", "Priya"] as const;
const NOTES = ["Weekly grocery", "Milk", "Auto fare", "Recharge", "Temple", "Tea", "Stationery"];
const WALLET_NAMES = ["Lakshmi - Cash", "Ravi - UPI", "Arun - Bank", "Home cash box"];

const rupees = (rng: Rng, min = 10, max = 5000): string =>
  `${rng.int(min, max)}.${String(rng.int(0, 99)).padStart(2, "0")}`;
const isoDay = (rng: Rng): string =>
  `2026-${String(rng.int(1, 12)).padStart(2, "0")}-${String(rng.int(1, 28)).padStart(2, "0")}`;

type In<F extends (c: string) => z.ZodType> = z.input<ReturnType<F>>;

export type TransactionFormInput = In<typeof makeTransactionSchema>;

export function makeTransaction(
  rng: Rng,
  overrides: Partial<TransactionFormInput> = {},
): TransactionFormInput {
  return {
    kind: "expense",
    amount: rupees(rng),
    occurredOn: isoDay(rng),
    walletId: rng.uuid(),
    categoryId: rng.uuid(),
    memberId: rng.uuid(),
    paymentMethod: rng.pick(["upi", "cash", "card"] as const),
    note: rng.pick(NOTES),
    ...overrides,
  };
}

/** A valid transfer between two distinct wallets. */
export function makeTransfer(
  rng: Rng,
  overrides: Partial<TransactionFormInput> = {},
): TransactionFormInput {
  return makeTransaction(rng, {
    kind: "transfer",
    categoryId: null,
    toWalletId: rng.uuid(),
    ...overrides,
  });
}

export function makeWallet(
  rng: Rng,
  overrides: Partial<In<typeof makeWalletSchema>> = {},
): In<typeof makeWalletSchema> {
  return {
    name: rng.pick(WALLET_NAMES),
    kind: rng.pick(["cash", "bank", "card"] as const),
    memberId: rng.uuid(),
    openingBalance: rupees(rng, 0, 20000),
    ...overrides,
  };
}

export function makeCategory(
  rng: Rng,
  overrides: Partial<z.input<typeof categoryInput>> = {},
): z.input<typeof categoryInput> {
  return {
    kind: "expense",
    name: rng.pick(["Grocery", "Petrol", "Medical", "WiFi"]),
    groupKey: rng.pick(["food", "transport", "health", "home"] as const),
    icon: "shopping-cart",
    sortOrder: rng.int(0, 50),
    ...overrides,
  };
}

export function makeBill(
  rng: Rng,
  overrides: Partial<In<typeof makeBillSchema>> = {},
): In<typeof makeBillSchema> {
  return {
    name: rng.pick(["EB bill", "WiFi", "Gas"]),
    categoryId: rng.uuid(),
    amount: rupees(rng, 200, 3000),
    frequency: "monthly",
    dueDay: rng.int(1, 28),
    nextDueOn: isoDay(rng),
    ...overrides,
  };
}

export function makeDebt(
  rng: Rng,
  overrides: Partial<In<typeof makeDebtSchema>> = {},
): In<typeof makeDebtSchema> {
  return {
    kind: "home_loan",
    name: "Home loan - Example Bank",
    lender: "Example Bank",
    principal: String(rng.int(5, 40) * 100000),
    interestRateBps: rng.int(750, 1200),
    tenureMonths: rng.int(60, 240),
    startOn: isoDay(rng),
    ...overrides,
  };
}

export function makeDebtPayment(
  rng: Rng,
  overrides: Partial<In<typeof makeDebtPaymentSchema>> = {},
): In<typeof makeDebtPaymentSchema> {
  const principal = rng.int(1000, 9000);
  const interest = rng.int(500, 5000);
  return {
    debtId: rng.uuid(),
    walletId: rng.uuid(),
    occurredOn: isoDay(rng),
    amount: String(principal + interest),
    principal: String(principal),
    interest: String(interest),
    ...overrides,
  };
}

export function makeAsset(
  rng: Rng,
  overrides: Partial<In<typeof makeAssetSchema>> = {},
): In<typeof makeAssetSchema> {
  return {
    kind: "savings",
    name: "Savings pot",
    value: rupees(rng, 1000, 90000),
    valuedOn: isoDay(rng),
    ...overrides,
  };
}

export function makeGoldAsset(
  rng: Rng,
  overrides: Partial<In<typeof makeAssetSchema>> = {},
): In<typeof makeAssetSchema> {
  return {
    kind: "gold",
    name: "Gold chain",
    goldGrams: `${rng.int(8, 80)}.${String(rng.int(0, 999)).padStart(3, "0")}`,
    goldPurity: 22,
    valuedOn: isoDay(rng),
    ...overrides,
  };
}

export function makeBudget(
  rng: Rng,
  overrides: Partial<In<typeof makeBudgetSchema>> = {},
): In<typeof makeBudgetSchema> {
  return {
    categoryId: rng.uuid(),
    month: `2026-${String(rng.int(1, 12)).padStart(2, "0")}-01`,
    limit: String(rng.int(5, 50) * 100),
    ...overrides,
  };
}

export function makeGoal(
  rng: Rng,
  overrides: Partial<In<typeof makeGoalSchema>> = {},
): In<typeof makeGoalSchema> {
  return { name: "Close gold loan", target: String(rng.int(10, 100) * 1000), ...overrides };
}

export function makeBalanceCheck(
  rng: Rng,
  overrides: Partial<In<typeof makeBalanceCheckSchema>> = {},
): In<typeof makeBalanceCheckSchema> {
  return {
    walletId: rng.uuid(),
    checkedOn: isoDay(rng),
    actual: rupees(rng, 0, 20000),
    ...overrides,
  };
}
