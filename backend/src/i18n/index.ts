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
import validation from "./en/validation.json";
import web from "./en/web.json";

export const enParts = { common, mobile, validation, web } as const;

export const en = {
  ...common,
  ...mobile,
  ...validation,
  ...web,
};

export type Messages = typeof en;
