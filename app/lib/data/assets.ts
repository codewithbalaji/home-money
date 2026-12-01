import type { AssetInput, AssetRecord } from "@home-money/backend/api";
import {
  type GoldPurity,
  type GoldUnit,
  goldRateFor,
  goldValue,
  gramsToUnit,
  parseGrams,
  unitToGrams,
} from "@home-money/backend/finance";
import { toMinor } from "@home-money/backend/money";
import type { AssetKind, AssetStatus } from "@home-money/backend/supabase";

export const ASSET_KINDS: AssetKind[] = [
  "property",
  "gold",
  "savings",
  "investment",
  "vehicle",
  "other",
];

/** Grams (3-decimal string) for a quantity typed in the household gold unit; null when invalid. */
export function gramsFromInput(qty: string, unit: GoldUnit): string | null {
  const text = qty.trim().replace(/,/g, "");
  if (text === "") return null;
  try {
    parseGrams(text);
    return unitToGrams(text, unit);
  } catch {
    return null;
  }
}

/**
 * Live preview for a gold asset: grams x the household rate for its purity. Null when the rate is
 * not set or the quantity is not valid.
 */
export function goldPreview(
  qty: string,
  unit: GoldUnit,
  purity: GoldPurity,
  rates: { rate22k: bigint | null; rate24k: bigint | null },
): { grams: string; valueMinor: bigint } | null {
  const grams = gramsFromInput(qty, unit);
  const rate = goldRateFor(purity, rates);
  if (grams === null || rate === null) return null;
  return { grams, valueMinor: goldValue(grams, purity, rate) };
}

/** Stored grams -> quantity text in the household unit, trailing zeros trimmed ("5.000" -> "5"). */
export function quantityText(grams: string, unit: GoldUnit): string {
  const q = gramsToUnit(grams, unit);
  return q.includes(".") ? q.replace(/\.?0+$/, "") : q;
}

/** Whole days between an ISO date and today (both YYYY-MM-DD); never negative. */
export function daysSince(iso: string, today: string): number {
  const ms = (s: string) => {
    const [y, m, d] = s.split("-").map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.max(0, Math.round((ms(today) - ms(iso)) / 86_400_000));
}

/** Non-sold assets grouped by kind, in display order, with a subtotal. */
export function groupAssets(assets: AssetRecord[]) {
  return ASSET_KINDS.map((kind) => {
    const items = assets.filter((a) => a.kind === kind && a.status !== "sold");
    return { kind, items, totalMinor: items.reduce((s, a) => s + a.valueMinor, 0n) };
  }).filter((g) => g.items.length > 0);
}

export interface AssetForm {
  kind: AssetKind;
  name: string;
  status: AssetStatus;
  /** Non-gold: amount in major units. */
  value: string;
  /** Gold: quantity typed in the household unit. */
  quantity: string;
  purity: GoldPurity;
}

export type AssetFormResult =
  | { ok: true; input: AssetInput }
  | { ok: false; error: "name" | "value" | "quantity" | "rate" };

/**
 * Validate the sheet and build the API input. Gold: grams (converted from the household unit) x
 * the rate for the purity is the value (previewed live; sent explicitly). `keepGrams` keeps the
 * stored grams when the quantity text was not edited, so unit rounding never drifts them.
 */
export function buildAssetInput(
  form: AssetForm,
  ctx: {
    unit: GoldUnit;
    currency: string;
    rates: { rate22k: bigint | null; rate24k: bigint | null };
    keepGrams?: { text: string; grams: string } | undefined;
  },
): AssetFormResult {
  if (form.name.trim() === "") return { ok: false, error: "name" };
  const base = { kind: form.kind, name: form.name.trim(), status: form.status };
  if (form.kind === "gold") {
    const grams =
      ctx.keepGrams && ctx.keepGrams.text === form.quantity.trim()
        ? ctx.keepGrams.grams
        : gramsFromInput(form.quantity, ctx.unit);
    if (grams === null || parseGrams(grams) === 0n) return { ok: false, error: "quantity" };
    const rate = goldRateFor(form.purity, ctx.rates);
    if (rate === null) return { ok: false, error: "rate" };
    return {
      ok: true,
      input: {
        ...base,
        goldGrams: grams,
        goldPurity: form.purity,
        valueMinor: goldValue(grams, form.purity, rate),
      },
    };
  }
  const cleaned = form.value.replace(/[,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { ok: false, error: "value" };
  try {
    return { ok: true, input: { ...base, valueMinor: toMinor(cleaned, ctx.currency) } };
  } catch {
    return { ok: false, error: "value" };
  }
}
