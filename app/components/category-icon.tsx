import { categoryColors } from "@home-money/backend/design";
import { View } from "react-native";
import { iconByName } from "../lib/icons";
import type { Category } from "../lib/types";

/** Lucide icon in the category hue, on the same hue at 12% opacity. */
export function CategoryIcon({
  category,
  size = 32,
}: {
  category: Pick<Category, "icon" | "color">;
  size?: 32 | 40;
}) {
  const hue = categoryColors[category.color];
  const Icon = iconByName(category.icon);
  return (
    <View
      className="items-center justify-center rounded-control"
      style={{ width: size, height: size, backgroundColor: `${hue}1F` }}
    >
      <Icon size={size === 32 ? 18 : 22} strokeWidth={1.75} color={hue} />
    </View>
  );
}
