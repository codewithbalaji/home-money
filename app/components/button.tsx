import { ActivityIndicator, Pressable, Text } from "react-native";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const BOX: Record<Variant, string> = {
  primary: "bg-primary active:bg-primary-hover disabled:opacity-40",
  secondary: "border border-border bg-surface active:bg-surface-muted disabled:opacity-40",
  danger: "bg-danger disabled:opacity-40",
  ghost: "active:bg-surface-muted disabled:opacity-40",
};
const LABEL: Record<Variant, string> = {
  primary: "text-on-primary",
  secondary: "text-text",
  danger: "text-on-primary",
  ghost: "text-primary",
};

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
  className = "",
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      className={`min-h-14 flex-row items-center justify-center rounded-control px-4 ${BOX[variant]} ${className}`}
    >
      {loading ? (
        <ActivityIndicator />
      ) : (
        <Text className={`font-inter-semibold text-body ${LABEL[variant]}`}>{label}</Text>
      )}
    </Pressable>
  );
}
