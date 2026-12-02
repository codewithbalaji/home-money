import { Pressable, Text, View } from "react-native";

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="tablist" className="flex-row rounded-control bg-surface-muted p-1">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            className={`min-h-10 flex-1 items-center justify-center rounded-control px-3 ${
              selected ? "border border-border bg-surface" : ""
            }`}
          >
            <Text
              className={`text-small ${selected ? "font-inter-semibold text-text" : "font-inter-medium text-text-muted"}`}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
