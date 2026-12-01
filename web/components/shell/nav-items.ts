import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  Landmark,
  LayoutDashboard,
  type LucideIcon,
  Scale,
  Settings,
  Target,
} from "lucide-react";

export type NavKey =
  | "overview"
  | "transactions"
  | "reports"
  | "bills"
  | "loans"
  | "plan"
  | "netWorth"
  | "settings";

export interface NavItem {
  key: NavKey;
  href: string;
  icon: LucideIcon;
}

/** Order from docs/WEB.md §1. Settings is pinned to the bottom of the sidebar. */
export const MAIN_NAV: NavItem[] = [
  { key: "overview", href: "/", icon: LayoutDashboard },
  { key: "transactions", href: "/transactions", icon: ArrowLeftRight },
  { key: "reports", href: "/reports", icon: BarChart3 },
  { key: "bills", href: "/bills", icon: CalendarClock },
  { key: "loans", href: "/loans", icon: Landmark },
  { key: "plan", href: "/plan", icon: Target },
  { key: "netWorth", href: "/net-worth", icon: Scale },
];

export const SETTINGS_NAV: NavItem = { key: "settings", href: "/settings", icon: Settings };

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
