import { type GoldUnit, gramsToUnit, unitToGrams } from "@home-money/backend/finance";

/** Quantity shown to the user, in the household's gold unit ("40.000" g -> "5" sovereign). */
export function goldQuantity(grams: string, unit: GoldUnit): string {
  return trimZeros(gramsToUnit(grams, unit));
}

/** What the user typed (in `unit`) -> grams string for the API; null when invalid. */
export function goldInputToGrams(qty: string, unit: GoldUnit): string | null {
  const t = qty.trim();
  if (!/^\d{1,5}(\.\d{1,3})?$/.test(t)) return null;
  try {
    return unitToGrams(t, unit);
  } catch {
    return null;
  }
}

/** "5.000" -> "5", "5.250" -> "5.25". */
export function trimZeros(s: string): string {
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
}

/** Whole days between two ISO dates (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}
