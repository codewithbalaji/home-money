import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";

/**
 * Per-route client messages: only the namespaces this route's client components use, so the root
 * layout does not ship every page's copy in every page's HTML. Nested providers replace `messages`,
 * so the shared namespaces used by page-level shell pieces (page header period picker / member
 * filter / "+ Add" → Quick Add, due badges, charts, form errors) are always included.
 */
const SHARED = [
  "webNav",
  "webShell",
  "webUi",
  "webDue",
  "webCharts",
  "validation",
  "webQuickAdd",
  "webTransactions",
] as const;

export async function RouteIntl({
  namespaces,
  children,
}: {
  namespaces: readonly string[];
  children: ReactNode;
}) {
  const all = (await getMessages()) as Record<string, unknown>;
  const names = new Set<string>([...SHARED, ...namespaces]);
  const messages = Object.fromEntries([...names].filter((n) => n in all).map((n) => [n, all[n]]));
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
