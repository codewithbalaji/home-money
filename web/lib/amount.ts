import {
  currencySymbol,
  formatMoney,
  formatSignedMoney,
  type TxKind,
} from "@home-money/backend/money";

export interface AmountPrefs {
  currency: string;
  number_system: "indian" | "international";
  locale?: string;
  hide_amounts: boolean;
}

export const HIDDEN_DOTS = "•••";

export interface FormatAmountOptions {
  prefs: AmountPrefs;
  kind?: TxKind;
  /** Short form (₹1.25L) for stat tiles and axes. Tables use exact amounts. */
  compact?: boolean;
}

/**
 * Display string for a positive stored amount.
 * expense `−₹500` · income `+₹500` · transfer / no kind `₹500` · hidden `₹ •••`.
 * Compact keeps the sign rules: `−₹1.25L`.
 */
export function formatAmount(minor: bigint | number, opts: FormatAmountOptions): string {
  const { prefs, kind, compact } = opts;
  const abs = typeof minor === "number" ? BigInt(Math.trunc(minor)) : minor;
  const fmt = {
    currency: prefs.currency,
    numberSystem: prefs.number_system,
    locale: prefs.locale,
    compact,
  };
  if (prefs.hide_amounts) {
    return `${currencySymbol(prefs.currency, prefs.locale)} ${HIDDEN_DOTS}`;
  }
  return kind ? formatSignedMoney(abs, kind, fmt) : formatMoney(abs, fmt);
}
