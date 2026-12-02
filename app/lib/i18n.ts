import "./intl-polyfills";
import * as messages from "@home-money/backend/i18n";
import { en } from "@home-money/backend/i18n";
import i18n from "i18next";
import ICU from "i18next-icu";
import { initReactI18next } from "react-i18next";

type Bundle = Record<string, unknown>;

/** Tamil strings, once the backend i18n package ships a `ta` export (until then: undefined). */
const ta = (messages as { ta?: Bundle }).ta;

export const LANGUAGES = ["en", ...(ta ? ["ta"] : [])] as const;
export type Language = "en" | "ta";

/** True when a Tamil bundle exists; the language picker enables Tamil automatically. */
export const TAMIL_AVAILABLE = !!ta;

/**
 * ICU MessageFormat (`{name}`, plurals), the same strings web's next-intl renders. Tamil falls back
 * to English per missing key, so a half-translated bundle never shows a raw key.
 */
i18n
  .use(new ICU())
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, ...(ta ? { ta: { translation: ta } } : {}) },
    lng: "en",
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    initAsync: false,
  });

/** "ta-IN" -> "ta"; anything unsupported (or missing) -> "en". */
export function resolveLanguage(
  locales: (string | null | undefined)[],
  hasTamil = TAMIL_AVAILABLE,
): Language {
  for (const l of locales) {
    if (!l) continue;
    const primary = l.toLowerCase().split(/[-_]/)[0];
    if (primary === "ta") return hasTamil ? "ta" : "en"; // asked for Tamil, not shipped yet: English
    if (primary === "en") return "en";
  }
  return "en";
}

export function setLanguage(language: Language) {
  if (i18n.language !== language) void i18n.changeLanguage(language);
}

export default i18n;

/** Swap the language of a BCP 47 locale, keeping its region ("en-IN" + ta -> "ta-IN"). */
export function languageLocale(lang: string, current: string | null | undefined): string {
  const region = current?.split(/[-_]/)[1] ?? "IN";
  return `${lang}-${region}`;
}
