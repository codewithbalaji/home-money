"use client";

import { formatDate } from "@home-money/backend/dates";
import { DATE_FORMATS } from "@home-money/backend/locale";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";

import { Field, NativeSelect, SectionCard, Toggle } from "./form-bits";
import { DATE_FORMAT_TO_DB, type DbDateFormat, dbToDateFormat } from "./mappers";
import { useAutosave } from "./use-autosave";

export interface PreferencesState {
  /** UI language; saved as the member's locale ("ta-IN"), keeping the household's region. */
  language: "en" | "ta";
  dateFormat: DbDateFormat;
  timeFormat: "h12" | "h24";
  numberSystem: "indian" | "international";
  compactAmounts: boolean;
  theme: "system" | "light" | "dark";
  hideAmounts: boolean;
  defaultWalletId: string;
  defaultPaymentMethod: "upi" | "cash" | "card" | "bank_transfer" | "other";
}

export function PreferencesForm({
  initial,
  wallets,
  timezone,
  region,
}: {
  region: string;
  initial: PreferencesState;
  wallets: { id: string; name: string }[];
  timezone: string;
}) {
  const t = useTranslations("webSettings");
  const { setTheme } = useTheme();
  const [s, set] = useAutosave<PreferencesState>(
    initial,
    ({ language, ...c }) => ({
      ...c,
      ...(language ? { locale: `${language}-${region}` } : {}),
      defaultWalletId: c.defaultWalletId === undefined ? undefined : c.defaultWalletId || null,
    }),
    t("saved"),
    (c) => {
      if (c.theme) setTheme(c.theme);
    },
  );
  const sample = (f: DbDateFormat) =>
    formatDate("2026-12-01", { date_format: dbToDateFormat(f), timezone });
  const pm = ["upi", "cash", "card", "bank_transfer", "other"] as const;

  return (
    <>
      <p className="text-small text-muted-foreground">{t("prefs.intro")}</p>
      <SectionCard title={t("prefs.displayTitle")}>
        <Field label={t("prefs.language")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={s.language}
              onChange={(v) => set({ language: v as "en" | "ta" })}
              options={[
                { value: "en", label: t("prefs.languageEnglish") },
                { value: "ta", label: t("prefs.languageTamil") },
              ]}
            />
          )}
        </Field>
        <Field label={t("prefs.dateFormat")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={s.dateFormat}
              onChange={(v) => set({ dateFormat: v as DbDateFormat })}
              options={DATE_FORMATS.map((f) => ({
                value: DATE_FORMAT_TO_DB[f],
                label: sample(DATE_FORMAT_TO_DB[f]),
              }))}
            />
          )}
        </Field>
        <Field label={t("prefs.timeFormat")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={s.timeFormat}
              onChange={(v) => set({ timeFormat: v as "h12" | "h24" })}
              options={[
                { value: "h12", label: t("prefs.time12", { example: "9:00 PM" }) },
                { value: "h24", label: t("prefs.time24", { example: "21:00" }) },
              ]}
            />
          )}
        </Field>
        <Field label={t("prefs.numberStyle")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={s.numberSystem}
              onChange={(v) => set({ numberSystem: v as PreferencesState["numberSystem"] })}
              options={[
                { value: "indian", label: t("prefs.numberIndian", { example: "1,25,000" }) },
                {
                  value: "international",
                  label: t("prefs.numberInternational", { example: "125,000" }),
                },
              ]}
            />
          )}
        </Field>
        <Toggle
          label={t("prefs.shortAmounts")}
          hint={t("prefs.shortAmountsHint")}
          checked={s.compactAmounts}
          onChange={(v) => set({ compactAmounts: v })}
        />
        <Field label={t("prefs.theme")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={s.theme}
              onChange={(v) => set({ theme: v as PreferencesState["theme"] })}
              options={[
                { value: "system", label: t("prefs.themeSystem") },
                { value: "light", label: t("prefs.themeLight") },
                { value: "dark", label: t("prefs.themeDark") },
              ]}
            />
          )}
        </Field>
      </SectionCard>

      <SectionCard title={t("prefs.privacyTitle")}>
        <Toggle
          label={t("prefs.hideAmounts")}
          hint={t("prefs.hideAmountsHint")}
          checked={s.hideAmounts}
          onChange={(v) => set({ hideAmounts: v })}
        />
      </SectionCard>

      <SectionCard title={t("prefs.quickAddTitle")}>
        <Field label={t("prefs.defaultWallet")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={s.defaultWalletId}
              onChange={(v) => set({ defaultWalletId: v })}
              options={[
                { value: "", label: t("prefs.noWallet") },
                ...wallets.map((w) => ({ value: w.id, label: w.name })),
              ]}
            />
          )}
        </Field>
        <Field label={t("prefs.defaultPaymentMethod")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={s.defaultPaymentMethod}
              onChange={(v) =>
                set({ defaultPaymentMethod: v as PreferencesState["defaultPaymentMethod"] })
              }
              options={pm.map((m) => ({ value: m, label: t(`prefs.pm.${m}`) }))}
            />
          )}
        </Field>
      </SectionCard>
    </>
  );
}
