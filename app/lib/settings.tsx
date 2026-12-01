import { formatDate, type IsoDate } from "@home-money/backend/dates";
import {
  type HouseholdSettings,
  type MemberPreferences,
  type ResolvedPrefs,
  resolvePrefs,
} from "@home-money/backend/locale";
import { currencySymbol, formatMoney } from "@home-money/backend/money";
import { createContext, type ReactNode, useContext, useMemo } from "react";

export interface Settings {
  prefs: ResolvedPrefs;
  /** `₹1,25,000` (or compact `₹1.25L` when `short_amounts` and `compact` is requested); `₹ •••` when hidden. */
  money: (minor: bigint, opts?: { compact?: boolean; ignoreHide?: boolean }) => string;
  /** Per the member's date format. */
  date: (iso: IsoDate | Date) => string;
  /** `₹ •••` placeholder used when amounts are hidden. */
  masked: () => string;
  hideAmounts: boolean;
}

const SettingsContext = createContext<Settings | null>(null);

export function buildSettings(
  member?: MemberPreferences | null,
  household?: HouseholdSettings | null,
): Settings {
  const prefs = resolvePrefs(member, household);
  const masked = () => `${currencySymbol(prefs.currency, prefs.locale)} •••`;
  return {
    masked,
    prefs,
    hideAmounts: prefs.hide_amounts,
    money: (minor, opts) => {
      if (prefs.hide_amounts && !opts?.ignoreHide) return masked();
      return formatMoney(minor, {
        currency: prefs.currency,
        numberSystem: prefs.number_system,
        locale: prefs.locale,
        compact: !!opts?.compact && prefs.short_amounts,
      });
    },
    date: (iso) => formatDate(iso, { date_format: prefs.date_format, timezone: prefs.timezone }),
  };
}

/** Provide formatters from member prefs + household settings (both optional until loaded). */
export function SettingsProvider({
  member,
  household,
  children,
}: {
  member?: MemberPreferences | null;
  household?: HouseholdSettings | null;
  children: ReactNode;
}) {
  const value = useMemo(() => buildSettings(member, household), [member, household]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}
