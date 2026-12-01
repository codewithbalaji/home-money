import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Text, View } from "react-native";
import { useUpdateAvailable } from "../lib/update/use-update";
import { Button } from "./button";

/** "Update available" with a Download button that opens the GitHub release page. */
export function UpdateBanner() {
  const { t } = useTranslation();
  const release = useUpdateAvailable();
  const [hidden, setHidden] = useState(false);
  if (!release || hidden) return null;
  return (
    <View testID="update-banner" className="gap-3 rounded-card border border-border bg-surface p-4">
      <Text className="font-inter-medium text-body text-text">
        {t("mobileP4.update.title", { version: release.tag.replace(/^v/, "") })}
      </Text>
      <View className="flex-row gap-3">
        <Button
          label={t("mobileP4.update.download")}
          onPress={() => void Linking.openURL(release.url).catch(() => {})}
        />
        <Button
          label={t("mobileP4.update.later")}
          variant="ghost"
          onPress={() => setHidden(true)}
        />
      </View>
    </View>
  );
}
