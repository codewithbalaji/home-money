import type { Metadata } from "next";
import { Inter, Noto_Sans_Tamil } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Providers } from "@/components/providers";

import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Not preloaded and its class is only applied for Tamil, so English pages never download it.
const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  variable: "--font-noto-tamil",
  display: "swap",
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: t("name"), description: t("tagline") };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [all, locale] = await Promise.all([getMessages(), getLocale()]);
  // Only ship the namespaces client components use.
  const {
    webNav,
    webShell,
    webAuth,
    webUi,
    webDue,
    webSettings,
    webOnboarding,
    validation,
    webCharts,
    webTransactions,
    webQuickAdd,
    webReports,
    webReports2,
  } = all;
  const messages = {
    webNav,
    webShell,
    webAuth,
    webUi,
    webDue,
    webSettings,
    webOnboarding,
    validation,
    webCharts,
    webTransactions,
    webQuickAdd,
    webReports,
    webReports2,
  };
  return (
    <html
      lang={locale}
      className={locale === "ta" ? `${inter.variable} ${notoTamil.variable}` : inter.variable}
      suppressHydrationWarning
    >
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
