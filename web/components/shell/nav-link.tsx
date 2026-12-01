"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { isActive, MAIN_NAV, type NavKey, SETTINGS_NAV } from "./nav-items";

/** Takes the nav key (not the item): icon components cannot cross the server/client boundary. */
export function NavLink({ navKey, onNavigate }: { navKey: NavKey; onNavigate?: () => void }) {
  const item = [...MAIN_NAV, SETTINGS_NAV].find((i) => i.key === navKey) ?? SETTINGS_NAV;
  const t = useTranslations("webNav");
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-md px-3 text-small font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-primary-soft text-primary" : "text-text hover:bg-muted",
      )}
    >
      <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      {t(item.key)}
    </Link>
  );
}
