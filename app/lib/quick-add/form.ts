import type { IsoDate } from "@home-money/backend/dates";
import { fromMinor, toMinor } from "@home-money/backend/money";
import type { TxKind } from "../types";
import type { QuickAddInput, QuickAddRecord } from "./types";

export interface QuickAddForm {
  kind: TxKind;
  /** Amount typed on the keypad in major units, e.g. "149.50" ("" = zero). */
  digits: string;
  categoryId: string | null;
  walletId: string | null;
  fromWalletId: string | null;
  toWalletId: string | null;
  memberId: string;
  occurredOn: IsoDate;
  note: string;
}

export function amountMinor(digits: string, currency: string): bigint {
  const text = digits.endsWith(".") ? digits.slice(0, -1) : digits;
  return toMinor(text === "" ? "0" : text, currency);
}

/** True when the household requires a note at this amount and the form has none. */
export function noteMissing(
  form: QuickAddForm,
  currency: string,
  requireNoteAboveMinor: bigint | null | undefined,
): boolean {
  if (requireNoteAboveMinor == null || form.note.trim() !== "") return false;
  return amountMinor(form.digits, currency) >= requireNoteAboveMinor;
}

/** Amount > 0 and a category (Move: two different wallets); plus the household note rule. */
export function canSave(
  form: QuickAddForm,
  rule?: { currency: string; requireNoteAboveMinor: bigint | null | undefined },
): boolean {
  if (form.digits === "" || /^0*\.?0*$/.test(form.digits)) return false;
  if (rule && noteMissing(form, rule.currency, rule.requireNoteAboveMinor)) return false;
  if (form.kind === "transfer") {
    return !!form.fromWalletId && !!form.toWalletId && form.fromWalletId !== form.toWalletId;
  }
  return !!form.categoryId && !!form.walletId;
}

export function toInput(form: QuickAddForm, currency: string): QuickAddInput {
  const transfer = form.kind === "transfer";
  return {
    kind: form.kind,
    amountMinor: amountMinor(form.digits, currency),
    memberId: form.memberId,
    occurredOn: form.occurredOn,
    note: form.note.trim() || null,
    categoryId: transfer ? null : form.categoryId,
    walletId: transfer ? null : form.walletId,
    fromWalletId: transfer ? form.fromWalletId : null,
    toWalletId: transfer ? form.toWalletId : null,
  };
}

/** Keypad text for an amount: exact ("149.50"), whole amounts without a fraction ("150"). */
export function digitsFromMinor(minor: bigint, currency: string): string {
  const [whole = "", frac = ""] = fromMinor(minor, currency).split(".");
  const int = whole.replace(/^0+/, "");
  if (/^0*$/.test(frac)) return int;
  return `${int === "" ? "0" : int}.${frac}`;
}

/** Form state for a saved record. Paise are kept: the keypad takes decimals for the currency. */
export function formFromRecord(r: QuickAddRecord, currency: string): QuickAddForm {
  return {
    kind: r.kind,
    digits: digitsFromMinor(r.amountMinor, currency),
    categoryId: r.categoryId,
    walletId: r.walletId,
    fromWalletId: r.fromWalletId,
    toWalletId: r.toWalletId,
    memberId: r.memberId,
    occurredOn: r.occurredOn,
    note: r.note ?? "",
  };
}
