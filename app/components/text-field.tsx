import { Text, TextInput, type TextInputProps, View } from "react-native";
import { useTheme } from "../lib/theme-provider";

export function TextField({
  label,
  error,
  ...input
}: { label: string; error?: string | undefined } & Omit<
  TextInputProps,
  "placeholderTextColor" | "className"
>) {
  const { colors } = useTheme();
  return (
    <View className="gap-1">
      <Text className="font-inter-medium text-small text-text">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors["text-muted"]}
        className={`min-h-12 rounded-control border bg-surface-muted px-3 font-sans text-body text-text ${
          error ? "border-danger" : "border-border"
        }`}
        {...input}
      />
      {error ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
