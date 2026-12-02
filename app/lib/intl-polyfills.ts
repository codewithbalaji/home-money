/**
 * Hermes (Android) ships no Intl.PluralRules, so ICU plurals (`{count, plural, …}`) fail and
 * i18next-icu shows the raw message. `polyfill` installs only when the engine lacks support;
 * locale data covers the languages we ship (en, ta). Must load before lib/i18n initialises.
 */
import "@formatjs/intl-pluralrules/polyfill.js";
import "@formatjs/intl-pluralrules/locale-data/en.js";
import "@formatjs/intl-pluralrules/locale-data/ta.js";
