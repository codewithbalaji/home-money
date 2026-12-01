"use client";

import { formatDate, type IsoDate } from "@home-money/backend/dates";
import type { ResolvedPrefs } from "@home-money/backend/locale";
import { createContext, type ReactNode, useContext, useMemo } from "react";

import { type FormatAmountOptions, formatAmount } from "@/lib/amount";

export interface Settings {
  prefs: ResolvedPrefs;
  /** `₹1,25,000`; honours hide-amounts. Pass `{ kind, compact }` for signs / short form. */
  money: (minor: bigint | number, opts?: Omit<FormatAmountOptions, "prefs">) => string;
  /** `01/12/2026` per the member's date format. */
  date: (iso: IsoDate) => string;
}

const SettingsContext = createContext<Settings | null>(null);

export function createSettings(prefs: ResolvedPrefs): Settings {
  return {
    prefs,
    money: (minor, opts) => formatAmount(minor, { ...opts, prefs }),
    date: (iso) =>
      formatDate(iso, {
        date_format: prefs.date_format,
        timezone: prefs.timezone,
        locale: prefs.locale,
      }),
  };
}

/** Wrap authenticated routes with the member's resolved prefs (`resolvePrefs()` output). */
export function SettingsProvider({
  prefs,
  children,
}: {
  prefs: ResolvedPrefs;
  children: ReactNode;
}) {
  const value = useMemo(() => createSettings(prefs), [prefs]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside <SettingsProvider>");
  return ctx;
}
