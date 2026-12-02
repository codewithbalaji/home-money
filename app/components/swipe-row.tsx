import type { ReactNode } from "react";
import { Pressable, Text } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";

/** Swipe left to reveal a destructive action; opening it (or tapping it) fires `onAction`. */
export function SwipeRow({
  label,
  onAction,
  children,
}: {
  label: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={72}
      overshootRight={false}
      onSwipeableOpen={onAction}
      renderRightActions={() => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onAction}
          className="w-24 items-center justify-center bg-danger"
        >
          <Text className="font-inter-semibold text-body text-on-primary">{label}</Text>
        </Pressable>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}
