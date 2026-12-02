import { en, ta } from "@home-money/backend/i18n";
import { headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { getAppContext } from "@/lib/session";

export type AppLocale = "en" | "ta";

type Tree = { [key: string]: string | Tree };

/** Deep merge: `over` wins, anything it lacks comes from `base` (Tamil falls back to English per key). */
function mergeMessages(base: Tree, over: Tree): Tree {
  const out: Tree = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const current = out[key];
    out[key] =
      typeof value === "object" && typeof current === "object"
        ? mergeMessages(current, value)
        : value;
  }
  return out;
}

const taMessages = mergeMessages(en as unknown as Tree, ta as unknown as Tree);

/** "ta-IN" / "ta" -> ta; anything else -> en. */
export function languageOf(locale: string | null | undefined): AppLocale {
  return locale?.toLowerCase().split(/[-_]/)[0] === "ta" ? "ta" : "en";
}

/** Best of Tamil or English from an Accept-Language header (for signed-out pages). */
export function languageFromAcceptLanguage(header: string | null): AppLocale {
  if (!header) return "en";
  let best: { lang: AppLocale; q: number } | null = null;
  for (const part of header.split(",")) {
    const [tag, ...params] = part.trim().split(";");
    const lang = tag?.trim().toLowerCase().split("-")[0];
    if (lang !== "ta" && lang !== "en") continue;
    const qParam = params.find((p) => p.trim().startsWith("q="));
    const q = qParam ? Number(qParam.trim().slice(2)) : 1;
    if (Number.isFinite(q) && q > 0 && (!best || q > best.q)) best = { lang, q };
  }
  return best?.lang ?? "en";
}

/** The UI language for this request: the member's preference, else the household's, else the browser's. */
export async function resolveRequestLanguage(): Promise<AppLocale> {
  const { user, my } = await getAppContext();
  if (user && my) return languageOf(my.preferences?.locale ?? my.household.locale);
  return languageFromAcceptLanguage((await headers()).get("accept-language"));
}

export default getRequestConfig(async () => {
  const locale = await resolveRequestLanguage();
  return { locale, messages: locale === "ta" ? taMessages : en };
});
