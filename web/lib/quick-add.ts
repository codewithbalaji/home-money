import type { CategoryRecord } from "@home-money/backend/api";
import { makeTransactionSchema, type TransactionInput } from "@home-money/backend/schemas";
import type { PaymentMethod, TxnKind } from "@home-money/backend/supabase";

export interface FormState {
  kind: TxnKind;
  amount: string;
  categoryId: string;
  walletId: string;
  toWalletId: string;
  memberId: string;
  occurredOn: string;
  paymentMethod: PaymentMethod;
  note: string;
}

export interface FormDefaults {
  memberId: string;
  walletId: string;
  paymentMethod: PaymentMethod;
  today: string;
}

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  "upi",
  "cash",
  "card",
  "bank_transfer",
  "other",
];

/** Initial Quick Add state from the member's preferences. */
export function initialState(d: FormDefaults, kind: TxnKind = "expense"): FormState {
  return {
    kind,
    amount: "",
    categoryId: "",
    walletId: d.walletId,
    toWalletId: "",
    memberId: d.memberId,
    occurredOn: d.today,
    paymentMethod: d.paymentMethod,
    note: "",
  };
}

/** State to keep after "Add another": same kind, wallet, member, date and method; clear the rest. */
export function stateAfterAdd(s: FormState): FormState {
  return { ...s, amount: "", note: "", categoryId: "" };
}

export type FieldErrors = Partial<Record<keyof FormState, string>>;

export type ParseResult = { ok: true; data: TransactionInput } | { ok: false; errors: FieldErrors };

const FIELD: Record<string, keyof FormState> = {
  kind: "kind",
  amount: "amount",
  occurredOn: "occurredOn",
  walletId: "walletId",
  toWalletId: "toWalletId",
  categoryId: "categoryId",
  memberId: "memberId",
  paymentMethod: "paymentMethod",
  note: "note",
};

/** Validate with the shared zod schema. Errors are i18n keys (e.g. "validation.amount.positive"). */
export function parseForm(s: FormState, currency: string): ParseResult {
  const isTransfer = s.kind === "transfer";
  const result = makeTransactionSchema(currency).safeParse({
    kind: s.kind,
    amount: s.amount.trim(),
    occurredOn: s.occurredOn,
    walletId: s.walletId || undefined,
    toWalletId: isTransfer ? s.toWalletId || undefined : undefined,
    categoryId: isTransfer ? undefined : s.categoryId || undefined,
    memberId: s.memberId || undefined,
    paymentMethod: s.paymentMethod,
    note: s.note.trim(),
  });
  if (result.success) return { ok: true, data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = FIELD[String(issue.path[0])];
    if (field && !errors[field]) errors[field] = issue.message;
  }
  // zod skips cross-field rules while a field is invalid: report them together so the user fixes everything at once.
  if (isTransfer) {
    if (!s.toWalletId && !errors.toWalletId)
      errors.toWalletId = "validation.transaction.toWalletRequired";
  } else if (!s.categoryId && !errors.categoryId) {
    errors.categoryId = "validation.category.required";
  }
  return { ok: false, errors };
}

/** Categories of one kind, most used first (then the household's own order). */
export function orderCategories(
  categories: CategoryRecord[],
  usage: Map<string, number>,
  kind: "income" | "expense",
): CategoryRecord[] {
  return categories
    .filter((c) => c.kind === kind)
    .sort(
      (a, b) =>
        (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) ||
        a.sortOrder - b.sortOrder ||
        a.name.localeCompare(b.name),
    );
}

/** Pick the wallet to start with: preference if it still exists, else the first wallet. */
export function pickDefaultWallet(
  wallets: { id: string }[],
  preferredId: string | null | undefined,
): string {
  if (preferredId && wallets.some((w) => w.id === preferredId)) return preferredId;
  return wallets[0]?.id ?? "";
}
