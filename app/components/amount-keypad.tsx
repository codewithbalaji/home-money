import * as Haptics from "expo-haptics";
import { Delete } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../lib/theme-provider";

export type KeypadKey =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "00"
  | "."
  | "back";

export const DEFAULT_MAX_LENGTH = 9;

/**
 * Pure keypad reducer. `value` is the typed amount without leading zeros ("" means zero); it may
 * hold one "." when `decimals` > 0, followed by at most `decimals` digits ("149.50"), so paise
 * are never lost. `maxLength` counts every character.
 */
export function applyKey(
  value: string,
  key: KeypadKey,
  maxLength = DEFAULT_MAX_LENGTH,
  decimals = 0,
): string {
  if (key === "back") {
    const next = value.slice(0, -1);
    return next === "0" ? "" : next;
  }
  if (key === ".") {
    if (decimals <= 0 || value.includes(".")) return value;
    const next = value === "" ? "0." : `${value}.`;
    return next.length > maxLength ? value : next;
  }
  const dot = value.indexOf(".");
  if (dot !== -1) {
    const room = decimals - (value.length - dot - 1);
    if (room < key.length) return value;
  } else if (value === "" && (key === "0" || key === "00")) {
    return ""; // no leading zeros
  }
  const next = value + key;
  return next.length > maxLength ? value : next;
}

const rows = (decimals: number): KeypadKey[][] => [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [decimals > 0 ? "." : "00", "0", "back"],
];

/**
 * 3×4 keypad (1–9, 0, ⌫ and one corner key). The corner key is "." for currencies with decimals
 * (INR: 149.50) and "00" for whole-unit ones (JPY). Returns the new amount string; no system keyboard.
 */
export function AmountKeypad({
  value,
  onChange,
  maxLength = DEFAULT_MAX_LENGTH,
  decimals = 0,
  haptics = true,
}: {
  value: string;
  onChange: (digits: string) => void;
  maxLength?: number;
  /** Minor-unit decimals of the currency (`currencyDecimals`). */
  decimals?: number;
  haptics?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const press = (key: KeypadKey) => {
    if (haptics) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = applyKey(value, key, maxLength, decimals);
    if (next !== value) onChange(next);
  };
  return (
    <View className="gap-2">
      {rows(decimals).map((row) => (
        <View key={row.join("")} className="flex-row gap-2">
          {row.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={
                key === "back"
                  ? t("mobile.keypad.backspace")
                  : key === "."
                    ? t("mobileReports.keypad.decimal")
                    : key
              }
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
