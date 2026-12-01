import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Safe-area page with a 22px title, 16 padding, 24 section gap. */
export function Screen({
  title,
  action,
  scroll = true,
  children,
}: {
  title?: string;
  action?: ReactNode;
  scroll?: boolean;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const body = (
    <>
      {title ? (
        <View className="flex-row items-center justify-between">
          <Text accessibilityRole="header" className="font-inter-semibold text-page text-text">
            {title}
          </Text>
          {action}
        </View>
      ) : null}
      {children}
    </>
  );
  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      {scroll ? (
        <ScrollView contentContainerClassName="gap-6 p-4" keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        <View className="flex-1 gap-6 p-4">{body}</View>
      )}
    </View>
  );
}
