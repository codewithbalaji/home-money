import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";

/**
 * Per-route client messages: only the namespaces this route's client components use, so the root
 * layout does not ship every page's copy in every page's HTML. Nested providers replace `messages`,
 * so list everything the subtree needs (webUi for dialogs, validation for form errors).
 */
export async function RouteIntl({
  namespaces,
  children,
}: {
  namespaces: readonly string[];
  children: ReactNode;
}) {
  const all = (await getMessages()) as Record<string, unknown>;
  const messages = Object.fromEntries(namespaces.map((n) => [n, all[n]]));
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
