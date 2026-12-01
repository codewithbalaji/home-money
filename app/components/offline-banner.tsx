import { WifiOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { useIsOnline, useQueuedCount } from "../lib/offline/queue";
import { useTheme } from "../lib/theme-provider";

/** Offline and/or unsynced entries: says what is happening and that nothing is lost. */
export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const online = useIsOnline();
  const count = useQueuedCount();
  if (online && count === 0) return null;
  const message = online
    ? t("mobileP4.banner.syncing", { count })
    : count > 0
      ? t("mobileP4.banner.offlineQueued", { count })
      : t("mobileP4.banner.offline");
  return (
    <View
      accessibilityRole="alert"
      testID="offline-banner"
      className="flex-row items-center gap-3 rounded-card border border-warning bg-surface px-4 py-3"
    >
      <WifiOff size={20} strokeWidth={1.75} color={colors.warning} />
      <Text className="flex-1 font-inter-medium text-small text-text">{message}</Text>
    </View>
  );
}
