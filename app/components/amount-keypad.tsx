import * as Haptics from "expo-haptics";
import { Delete } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../lib/theme-provider";

export type KeypadKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "00" | "back";

export const DEFAULT_MAX_LENGTH = 9;

/** Pure keypad reducer. `value` is a digit string without leading zeros ("" means zero). */
export function applyKey(value: string, key: KeypadKey, maxLength = DEFAULT_MAX_LENGTH): string {
  if (key === "back") return value.slice(0, -1);
  if (value === "" && (key === "0" || key === "00")) return ""; // no leading zeros
  const next = value + key;
  return next.length > maxLength ? value : next;
}

const ROWS: KeypadKey[][] = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["00", "0", "back"],
];

/** 3×4 keypad (1–9, 00, 0, ⌫). Returns the new digit string; no system keyboard. */
export function AmountKeypad({
  value,
  onChange,
  maxLength = DEFAULT_MAX_LENGTH,
  haptics = true,
}: {
  value: string;
  onChange: (digits: string) => void;
  maxLength?: number;
  haptics?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const press = (key: KeypadKey) => {
    if (haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = applyKey(value, key, maxLength);
    if (next !== value) onChange(next);
  };
  return (
    <View className="gap-2">
      {ROWS.map((row) => (
        <View key={row.join("")} className="flex-row gap-2">
          {row.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === "back" ? t("mobile.keypad.backspace") : key}
              onPress={() => press(key)}
              className="h-16 flex-1 items-center justify-center rounded-control bg-surface-muted active:bg-border"
            >
              {key === "back" ? (
                <Delete size={24} strokeWidth={1.75} color={colors.text} />
              ) : (
                <Text className="font-inter-medium text-text" style={{ fontSize: 22 }}>
                  {key}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}
