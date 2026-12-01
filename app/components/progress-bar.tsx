import { View } from "react-native";
import { useTheme } from "../lib/theme-provider";

export type BarTone = "primary" | "warning" | "danger";

/** Flat 8px bar. Always pair with a text label/percentage; color alone never carries meaning. */
export function ProgressBar({
  pct,
  tone = "primary",
  label,
}: {
  pct: number;
  tone?: BarTone;
  label?: string;
}) {
  const { colors } = useTheme();
  const width = Math.max(0, Math.min(100, pct));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(width) }}
      className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
    >
      <View
        className="h-2 rounded-full"
        style={{ width: `${width}%`, backgroundColor: colors[tone] }}
      />
    </View>
  );
}
