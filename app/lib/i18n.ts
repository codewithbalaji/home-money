import { en } from "@home-money/backend/i18n";
import i18n from "i18next";
import ICU from "i18next-icu";
import { initReactI18next } from "react-i18next";

/** ICU MessageFormat (`{name}`, plurals) — the same strings web's next-intl renders. */
i18n
  .use(new ICU())
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    lng: "en",
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    initAsync: false,
  });

export default i18n;
