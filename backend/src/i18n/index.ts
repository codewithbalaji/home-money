/**
 * English UI strings, ICU MessageFormat (`{name}`, `{count, plural, one {# entry} other {# entries}}`).
 * Used by next-intl (web) and i18next + i18next-icu (app) — never use i18next `{{var}}` syntax.
 *
 * One JSON file per area so parallel work doesn't collide. To add an area:
 * create `en/<area>.json` (top-level keys namespaced by area) and add one import + spread below.
 * Top-level keys must be unique across files (checked by i18n.test.ts).
 */
import common from "./en/common.json";
import mobile from "./en/mobile.json";
import mobileNotify from "./en/mobileNotify.json";
import mobileP4 from "./en/mobileP4.json";
import mobilePlan from "./en/mobilePlan.json";
import mobileReports from "./en/mobileReports.json";
import mobileScreens from "./en/mobileScreens.json";
import mobileSettings from "./en/mobileSettings.json";
import validation from "./en/validation.json";
import web from "./en/web.json";
import webBills from "./en/webBills.json";
import webP4 from "./en/webP4.json";
import webPages from "./en/webPages.json";
import webPlan from "./en/webPlan.json";
import webReports2 from "./en/webReports2.json";
import webSettings from "./en/webSettings.json";
import ta_common from "./ta/common.json";
import ta_mobile from "./ta/mobile.json";
import ta_mobileNotify from "./ta/mobileNotify.json";
import ta_mobileP4 from "./ta/mobileP4.json";
import ta_mobilePlan from "./ta/mobilePlan.json";
import ta_mobileReports from "./ta/mobileReports.json";
import ta_mobileScreens from "./ta/mobileScreens.json";
import ta_mobileSettings from "./ta/mobileSettings.json";
import ta_validation from "./ta/validation.json";
import ta_web from "./ta/web.json";
import ta_webBills from "./ta/webBills.json";
import ta_webP4 from "./ta/webP4.json";
import ta_webPages from "./ta/webPages.json";
import ta_webPlan from "./ta/webPlan.json";
import ta_webReports2 from "./ta/webReports2.json";
import ta_webSettings from "./ta/webSettings.json";

export const enParts = {
  common,
  mobile,
  mobileNotify,
  mobileP4,
  mobilePlan,
  mobileReports,
  mobileScreens,
  mobileSettings,
  validation,
  web,
  webBills,
  webP4,
  webPages,
  webPlan,
  webReports2,
  webSettings,
} as const;

export const en = {
  ...common,
  ...mobile,
  ...mobileNotify,
  ...mobileP4,
  ...mobilePlan,
  ...mobileReports,
  ...mobileScreens,
  ...mobileSettings,
  ...validation,
  ...web,
  ...webBills,
  ...webP4,
  ...webPages,
  ...webPlan,
  ...webReports2,
  ...webSettings,
};

export type Messages = typeof en;

/**
 * Tamil strings (`ta/*.json`): same files and keys as `en` (checked by i18n.test.ts). Consumers
 * fall back to English per missing key.
 */
export const taParts = {
  common: ta_common,
  mobile: ta_mobile,
  mobileNotify: ta_mobileNotify,
  mobileP4: ta_mobileP4,
  mobilePlan: ta_mobilePlan,
  mobileReports: ta_mobileReports,
  mobileScreens: ta_mobileScreens,
  mobileSettings: ta_mobileSettings,
  validation: ta_validation,
  web: ta_web,
  webBills: ta_webBills,
  webP4: ta_webP4,
  webPages: ta_webPages,
  webPlan: ta_webPlan,
  webReports2: ta_webReports2,
  webSettings: ta_webSettings,
} as const;

export const ta: Messages = {
  ...ta_common,
  ...ta_mobile,
  ...ta_mobileNotify,
  ...ta_mobileP4,
  ...ta_mobilePlan,
  ...ta_mobileReports,
  ...ta_mobileScreens,
  ...ta_mobileSettings,
  ...ta_validation,
  ...ta_web,
  ...ta_webBills,
  ...ta_webP4,
  ...ta_webPages,
  ...ta_webPlan,
  ...ta_webReports2,
  ...ta_webSettings,
};
