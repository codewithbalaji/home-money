import { getPreset } from "@home-money/backend/locale";
import { formatMoney, toMinor } from "@home-money/backend/money";
import { useCallback } from "react";
import { useMyContext } from "./hooks";

/** Formats amounts in the household currency from the freshly loaded context (works during onboarding). */
export function useHouseholdMoney() {
  const ctx = useMyContext().data;
  const household = ctx?.household;
  const preset = getPreset(household?.country_code);
  const currency = household?.currency_code ?? preset.currency;
  const numberSystem = ctx?.preferences?.number_system ?? preset.number_system;
  const locale = household?.locale ?? preset.locale;
  const format = useCallback(
    (minor: bigint) => formatMoney(minor, { currency, numberSystem, locale }),
    [currency, numberSystem, locale],
  );
  return { currency, format };
}

/** "1,250.50" -> minor units; null when the text isn't a valid non-negative amount. */
export function parseAmount(input: string, currency: string): bigint | null {
  const cleaned = input.replace(/[,\s]/g, "");
  if (cleaned === "") return 0n;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  try {
    return toMinor(cleaned, currency);
  } catch {
    return null;
  }
}
