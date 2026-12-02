import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "./button";

/** Signed in, but nothing is cached and there is no connection: say so and offer Retry (never a blank splash). */
export function ConnectionRetry({
  onRetry,
  onSignOut,
}: {
  onRetry: () => void;
  onSignOut: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 justify-center gap-4 bg-bg px-6"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <Text accessibilityRole="header" className="font-inter-semibold text-page text-text">
        {t("mobileP4.offlineStart.title")}
      </Text>
      <Text className="font-sans text-body text-text-muted">{t("mobileP4.offlineStart.body")}</Text>
      <Button label={t("mobileP4.offlineStart.retry")} onPress={onRetry} />
      <Button label={t("mobileP4.offlineStart.signOut")} variant="ghost" onPress={onSignOut} />
    </View>
  );
}
