import type { IsoDate } from "@home-money/backend/dates";
import { toMinor } from "@home-money/backend/money";
import type { TxKind } from "../types";
import type { QuickAddInput } from "./types";

export interface QuickAddForm {
  kind: TxKind;
  /** Digit string from the keypad, whole major units ("" = zero). */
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
  return toMinor(digits === "" ? "0" : digits, currency);
}

/** Amount > 0 and a category (Move: two different wallets). */
export function canSave(form: QuickAddForm): boolean {
  if (form.digits === "" || /^0+$/.test(form.digits)) return false;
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
