import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Option } from "../../components/settings/option-sheet";
import { COUNTRY_LIST } from "./onboarding";
import { listTimezones } from "./options";

function listCurrencies(extra: string[]): string[] {
  let codes: string[] = [];
  try {
    const sv = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] })
      .supportedValuesOf;
    codes = sv ? sv("currency") : [];
  } catch {
    codes = [];
  }
  return [...new Set([...extra, ...codes])].sort();
}

/** Translated option lists shared by onboarding and household settings. */
export function useOptionLists(currentTimezone?: string, currentCurrency?: string) {
  const { t } = useTranslation();
  return useMemo(() => {
    const months: Option<string>[] = Array.from({ length: 12 }, (_, i) => ({
      value: String(i + 1),
      label: t(`mobileSettings.months.${i + 1}`),
    }));
    const weekStarts: Option<string>[] = (["monday", "sunday", "saturday"] as const).map((w) => ({
      value: w,
      label: t(`mobileSettings.weekStart.${w}`),
    }));
    const countries: Option<string>[] = COUNTRY_LIST.map((c) => ({
      value: c.country,
      label: c.name,
    }));
    const timezones: Option<string>[] = listTimezones([
      ...COUNTRY_LIST.map((c) => c.timezone),
      ...(currentTimezone ? [currentTimezone] : []),
    ]).map((z) => ({ value: z, label: z }));
    const currencies: Option<string>[] = listCurrencies([
      ...COUNTRY_LIST.map((c) => c.currency),
      ...(currentCurrency ? [currentCurrency] : []),
    ]).map((c) => ({ value: c, label: c }));
    const cycleDays: Option<string>[] = Array.from({ length: 28 }, (_, i) => ({
      value: String(i + 1),
      label: String(i + 1),
    }));
    return { months, weekStarts, countries, timezones, currencies, cycleDays };
  }, [t, currentTimezone, currentCurrency]);
}
