import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../lib/theme-provider";

/** Stack screen: back arrow + title (18 semibold), scrolling body with 16 padding, 24 gap. */
export function SubScreen({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      <View className="min-h-14 flex-row items-center gap-1 px-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile.common.back")}
          onPress={() => router.back()}
          className="h-12 w-12 items-center justify-center rounded-full active:bg-surface-muted"
        >
          <ArrowLeft size={24} color={colors.text} strokeWidth={1.75} />
        </Pressable>
        <Text
          accessibilityRole="header"
          className="flex-1 font-inter-semibold text-section text-text"
        >
          {title}
        </Text>
      </View>
      <ScrollView contentContainerClassName="gap-6 p-4 pb-12" keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View className="border-t border-border bg-bg p-4">{footer}</View> : null}
    </View>
  );
}
