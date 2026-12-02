/**
 * Money helpers. Spec: AGENTS.md "Money", docs/SETTINGS.md §5.
 *
 * Representation: **bigint minor units** (paise, cents, yen...). The DB column is `bigint`, and
 * `bigint` keeps the same exact semantics end to end: no float drift, no 2^53 ceiling, and an
 * accidental `a + 0.1` is a type error. JS `number` would be safe to 2^53 paise (~9e13 rupees) but
 * silently permits fractional/NaN values; we prefer to make that impossible. Convert at the edges
 * only (`toMinor` for input, `fromMinor`/`formatMoney` for output). When reading a bigint column
 * through supabase-js (JSON), values arrive as number: wrap with `BigInt(value)`.
 */
import type { NumberSystem } from "../locale/presets";

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyError";
  }
}

const MINUS = "−"; // U+2212, used for negative display (never ASCII hyphen)
const decimalsCache = new Map<string, number>();

/** Minor-unit decimals for an ISO 4217 code (INR 2, JPY 0, KWD 3), from the platform's Intl data. */
export function currencyDecimals(currency: string): number {
  const cached = decimalsCache.get(currency);
  if (cached !== undefined) return cached;
  let digits: number;
  try {
    digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits as number;
  } catch {
    throw new MoneyError(`Unknown currency: ${currency}`);
  }
  decimalsCache.set(currency, digits);
  return digits;
}

/** Currency symbol (INR -> "₹", USD -> "$"). Falls back to the ISO code when no symbol exists. */
export function currencySymbol(currency: string, locale = "en"): string {
  const part = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  })
    .formatToParts(0)
    .find((p) => p.type === "currency");
  return part?.value ?? currency;
}

const pow10 = (n: number): bigint => 10n ** BigInt(n);

/**
 * Parse a user-entered amount ("149.50") into minor units. Strict: digits with an optional
 * fraction no longer than the currency's decimals. Rejects negatives, NaN, exponents, '1.234'.
 */
export function toMinor(input: string | number, currency: string): bigint {
  const decimals = currencyDecimals(currency);
  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new MoneyError("Amount must be a finite number");
    if (input < 0) throw new MoneyError("Amount must not be negative");
    input = String(input);
  }
  const text = input.trim();
  const m = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!m) throw new MoneyError(`Invalid amount: ${JSON.stringify(input)}`);
  const whole = m[1] as string;
  const frac = m[2] ?? "";
  if (frac.length > decimals) {
    throw new MoneyError(`Too many decimals for ${currency} (max ${decimals})`);
  }
  return BigInt(whole + frac.padEnd(decimals, "0"));
}

/** Minor units -> plain decimal string with full currency decimals ("14950" INR -> "149.50"). */
export function fromMinor(minor: bigint, currency: string): string {
  const decimals = currencyDecimals(currency);
  const neg = minor < 0n;
  const abs = neg ? -minor : minor;
  const digits = abs.toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, digits.length - decimals);
  const frac = digits.slice(digits.length - decimals);
  return `${neg ? "-" : ""}${whole}${decimals > 0 ? `.${frac}` : ""}`;
}

/** Group an integer digit string. Indian: 1,25,000. International: 125,000. */
export function groupDigits(digits: string, system: NumberSystem): string {
  if (system === "indian" && digits.length > 3) {
    const head = digits.slice(0, -3);
    const tail = digits.slice(-3);
    return `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${tail}`;
  }
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export interface FormatMoneyOptions {
  currency: string;
  numberSystem: NumberSystem;
  /** Use short form (₹1.25L / $125K) when the amount is large enough. */
  compact?: boolean;
  /** Locale used only to pick the currency symbol. */
  locale?: string;
}

/** `₹1,25,000` / `₹125,000`; decimals shown only when non-zero (`₹149.50`). Negatives use U+2212. */
export function formatMoney(minor: bigint, opts: FormatMoneyOptions): string {
  if (opts.compact) return formatCompactMoney(minor, opts);
  const decimals = currencyDecimals(opts.currency);
  const neg = minor < 0n;
  const abs = neg ? -minor : minor;
  const unit = pow10(decimals);
  const whole = groupDigits((abs / unit).toString(), opts.numberSystem);
  const fracN = abs % unit;
  const frac = fracN === 0n ? "" : `.${fracN.toString().padStart(decimals, "0")}`;
  return `${neg ? MINUS : ""}${currencySymbol(opts.currency, opts.locale)}${whole}${frac}`;
}

interface Unit {
  suffix: string;
  size: bigint; // in major units
}
const UNITS: Record<NumberSystem, Unit[]> = {
  indian: [
    { suffix: "Cr", size: 10_000_000n },
    { suffix: "L", size: 100_000n },
  ],
  international: [
    { suffix: "B", size: 1_000_000_000n },
    { suffix: "M", size: 1_000_000n },
    { suffix: "K", size: 1_000n },
  ],
};

/** Round abs/(unit) to hundredths, half up. */
function hundredths(absMinor: bigint, decimals: number, size: bigint): bigint {
  const d = pow10(decimals) * size;
  return (absMinor * 100n * 2n + d) / (d * 2n);
}

/** `₹1.25L`, `₹2.3Cr` (indian) / `$125K`, `$23M` (international). Below the smallest unit, full format. */
export function formatCompactMoney(minor: bigint, opts: FormatMoneyOptions): string {
  const decimals = currencyDecimals(opts.currency);
  const neg = minor < 0n;
  const abs = neg ? -minor : minor;
  const units = UNITS[opts.numberSystem];
  let idx = units.findIndex((u) => abs >= u.size * pow10(decimals));
  if (idx === -1) return formatMoney(minor, { ...opts, compact: false });
  let h = hundredths(abs, decimals, (units[idx] as Unit).size);
  const prev = units[idx - 1];
  if (prev && idx > 0) {
    // 99.999L rounds to 100.00L: promote to the next unit (1Cr) when the ratio is reached.
    const ratio = prev.size / (units[idx] as Unit).size;
    if (h >= ratio * 100n) {
      idx -= 1;
      h = hundredths(abs, decimals, prev.size);
    }
  }
  const whole = h / 100n;
  const frac = (h % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  const num = frac ? `${whole}.${frac}` : `${whole}`;
  const suffix = (units[idx] as Unit).suffix;
  return `${neg ? MINUS : ""}${currencySymbol(opts.currency, opts.locale)}${num}${suffix}`;
}

export type TxKind = "income" | "expense" | "transfer";

/** Direction-aware display for positive stored amounts: expense `−₹500`, income `+₹500`, transfer `₹500`. */
export function formatSignedMoney(minor: bigint, kind: TxKind, opts: FormatMoneyOptions): string {
  const body = formatMoney(minor < 0n ? -minor : minor, opts);
  if (kind === "expense") return `${MINUS}${body}`;
  if (kind === "income") return `+${body}`;
  return body;
}
