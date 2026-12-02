"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

const ITEMS = [
  { key: "profile", href: "/settings" },
  { key: "preferences", href: "/settings/preferences" },
  { key: "notifications", href: "/settings/notifications" },
  { key: "household", href: "/settings/household" },
  { key: "members", href: "/settings/members" },
  { key: "wallets", href: "/settings/wallets" },
  { key: "categories", href: "/settings/categories" },
  { key: "data", href: "/settings/data" },
] as const;

/** Left list on desktop, stacked list above the content on phones. */
export function SettingsNav() {
  const t = useTranslations("webSettings");
  const pathname = usePathname();
  return (
    <nav aria-label={t("navLabel")}>
      <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-1">
        {ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center rounded-md px-3 text-small font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "bg-primary-soft text-primary" : "text-text hover:bg-muted",
                )}
              >
                {t(`nav.${item.key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
