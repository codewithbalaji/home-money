import type { CategoryColorToken } from "@home-money/backend/design";
import {
  Banknote,
  Bus,
  Car,
  Coins,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Lightbulb,
  type LucideIcon,
  Milk,
  PiggyBank,
  Pill,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Stethoscope,
  Tag,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
} from "lucide-react";

import { cn } from "@/lib/utils";

/** lucide icon names stored on categories. Unknown names fall back to a tag. Add icons here as needed. */
export const ICONS: Record<string, LucideIcon> = {
  banknote: Banknote,
  bus: Bus,
  car: Car,
  coins: Coins,
  fuel: Fuel,
  gift: Gift,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  house: House,
  home: House,
  landmark: Landmark,
  lightbulb: Lightbulb,
  milk: Milk,
  "piggy-bank": PiggyBank,
  pill: Pill,
  shirt: Shirt,
  "shopping-bag": ShoppingBag,
  "shopping-cart": ShoppingCart,
  smartphone: Smartphone,
  stethoscope: Stethoscope,
  tag: Tag,
  utensils: Utensils,
  wallet: Wallet,
  wifi: Wifi,
  wrench: Wrench,
};

/** Curated names for the category icon picker (aliases excluded). */
export const CATEGORY_ICON_NAMES = Object.keys(ICONS).filter((n) => n !== "home");

// Full class strings so Tailwind can see them. Tint = hue at 12% opacity.
const TONES: Record<CategoryColorToken, string> = {
  "cat-home": "bg-cat-home/12 text-cat-home",
  "cat-food": "bg-cat-food/12 text-cat-food",
  "cat-transport": "bg-cat-transport/12 text-cat-transport",
  "cat-loans": "bg-cat-loans/12 text-cat-loans",
  "cat-education": "bg-cat-education/12 text-cat-education",
  "cat-personal": "bg-cat-personal/12 text-cat-personal",
  "cat-health": "bg-cat-health/12 text-cat-health",
  "cat-functions": "bg-cat-functions/12 text-cat-functions",
  "cat-gold": "bg-cat-gold/12 text-cat-gold",
  "cat-other": "bg-cat-other/12 text-cat-other",
};

export interface CategoryIconProps {
  /** lucide icon name, kebab-case (e.g. "shopping-cart"). */
  name?: string | null;
  color?: CategoryColorToken;
  /** 32 (tables, rows) or 40 (pickers). */
  size?: 32 | 40;
  className?: string;
}

/** Decorative: the category name always sits next to it, so it is hidden from screen readers. */
export function CategoryIcon({
  name,
  color = "cat-other",
  size = 32,
  className,
}: CategoryIconProps) {
  const Icon = (name ? ICONS[name] : undefined) ?? Tag;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md",
        size === 40 ? "size-10" : "size-8",
        TONES[color],
        className,
      )}
    >
      <Icon className={size === 40 ? "size-5" : "size-4"} strokeWidth={1.75} />
    </span>
  );
}
