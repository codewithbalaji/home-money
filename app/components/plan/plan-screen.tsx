import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../lib/theme-provider";

/** Plan stack screen: back arrow + title + optional action, refreshable scroll body, sticky footer. */
export function PlanScreen({
  title,
  action,
  footer,
  refreshing,
  onRefresh,
  children,
}: {
  title: string;
  action?: ReactNode;
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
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
          numberOfLines={1}
          className="flex-1 font-inter-semibold text-section text-text"
        >
          {title}
        </Text>
        {action}
      </View>
      <ScrollView
        contentContainerClassName="gap-6 p-4 pb-12"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined
        }
      >
        {children}
      </ScrollView>
      {footer ? <View className="border-t border-border bg-bg p-4">{footer}</View> : null}
    </View>
  );
}

/** Small text action for a header (Add / Edit). 48dp tall. */
export function HeaderAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-12 justify-center px-3 active:bg-surface-muted"
    >
      <Text className="font-inter-semibold text-body text-primary">{label}</Text>
    </Pressable>
  );
}

/** Section heading with an optional "See all" link. */
export function Section({
  title,
  onSeeAll,
  children,
}: {
  title: string;
  onSeeAll?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <View className="min-h-12 flex-row items-center justify-between">
        <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
          {title}
        </Text>
        {onSeeAll ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("mobilePlan.seeAll")} ${title}`}
            onPress={onSeeAll}
            className="min-h-12 justify-center pl-4"
          >
            <Text className="font-inter-medium text-small text-primary">
              {t("mobilePlan.seeAll")}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function Card({
  onPress,
  children,
  label,
}: {
  onPress?: () => void;
  children: ReactNode;
  label?: string;
}) {
  const cls = "gap-2 rounded-card border border-border bg-surface p-4";
  if (!onPress) return <View className={cls}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`${cls} active:bg-surface-muted`}
    >
      {children}
    </Pressable>
  );
}
