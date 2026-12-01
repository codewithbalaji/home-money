import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { useTheme } from "../../lib/theme-provider";

/** A titled card of rows separated by hairlines. */
export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      {title ? (
        <Text
          accessibilityRole="header"
          className="px-1 font-inter-medium text-small text-text-muted"
        >
          {title}
        </Text>
      ) : null}
      <View className="overflow-hidden rounded-card border border-border bg-surface">
        {children}
      </View>
    </View>
  );
}

function RowBox({ last, children }: { last?: boolean; children: ReactNode }) {
  return (
    <View className={`min-h-14 justify-center px-4 ${last ? "" : "border-b border-border"}`}>
      {children}
    </View>
  );
}

/** Tappable row: label (+ optional hint), current value on the right, chevron when it navigates. */
export function Row({
  label,
  value,
  hint,
  onPress,
  chevron = true,
  disabled,
  testID,
  last,
}: {
  label: string;
  value?: string | undefined;
  hint?: string | undefined;
  onPress?: (() => void) | undefined;
  chevron?: boolean;
  disabled?: boolean | undefined;
  testID?: string | undefined;
  last?: boolean | undefined;
}) {
  const { colors } = useTheme();
  const inner = (
    <View className="min-h-14 flex-row items-center gap-3 py-2">
      <View className="flex-1">
        <Text className={`font-sans text-body ${disabled ? "text-text-muted" : "text-text"}`}>
          {label}
        </Text>
        {hint ? <Text className="font-sans text-small text-text-muted">{hint}</Text> : null}
      </View>
      {value ? (
        <Text numberOfLines={1} className="max-w-[45%] font-sans text-small text-text-muted">
          {value}
        </Text>
      ) : null}
      {onPress && chevron && !disabled ? (
        <ChevronRight size={18} color={colors["text-muted"]} strokeWidth={1.75} />
      ) : null}
    </View>
  );
  return (
    <View className={last ? "" : "border-b border-border"}>
      {onPress && !disabled ? (
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={value ? `${label}, ${value}` : label}
          onPress={onPress}
          className="px-4 active:bg-surface-muted"
        >
          {inner}
        </Pressable>
      ) : (
        <View
          testID={testID}
          accessible
          accessibilityLabel={value ? `${label}, ${value}` : label}
          className="px-4"
        >
          {inner}
        </View>
      )}
    </View>
  );
}

export function SwitchRow({
  label,
  hint,
  value,
  onValueChange,
  disabled,
  testID,
  last,
}: {
  label: string;
  hint?: string | undefined;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean | undefined;
  testID?: string | undefined;
  last?: boolean | undefined;
}) {
  const { colors } = useTheme();
  return (
    <RowBox last={last === true}>
      <View className="min-h-14 flex-row items-center gap-3 py-2">
        <View className="flex-1">
          <Text className="font-sans text-body text-text">{label}</Text>
          {hint ? <Text className="font-sans text-small text-text-muted">{hint}</Text> : null}
        </View>
        <Switch
          testID={testID}
          accessibilityLabel={label}
          value={value}
          disabled={disabled}
          onValueChange={onValueChange}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.surface}
        />
      </View>
    </RowBox>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <Text className="px-1 font-sans text-small text-text-muted">{children}</Text>;
}
