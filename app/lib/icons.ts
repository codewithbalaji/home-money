import {
  Banknote,
  Car,
  CircleEllipsis,
  Coffee,
  Coins,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  type LucideIcon,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react-native";

/** Category icons are stored by lucide name in the DB; only names listed here render (else "other"). */
const ICONS: Record<string, LucideIcon> = {
  banknote: Banknote,
  car: Car,
  coffee: Coffee,
  coins: Coins,
  fuel: Fuel,
  gift: Gift,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  house: House,
  landmark: Landmark,
  "shopping-bag": ShoppingBag,
  "shopping-basket": ShoppingBasket,
  smartphone: Smartphone,
  utensils: Utensils,
  wallet: Wallet,
  zap: Zap,
};

export function iconByName(name: string | null | undefined): LucideIcon {
  return (name ? ICONS[name] : undefined) ?? CircleEllipsis;
}

/** Icon names that render (the category icon picker lists these). */
export const ICON_NAMES: readonly string[] = Object.keys(ICONS);
