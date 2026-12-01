import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

export function HelloCard() {
  const { t } = useTranslation();
  return (
    <View className="gap-2 rounded-card border border-border bg-surface p-4">
      <Text className="font-inter-semibold text-page text-text">{t("hello.title")}</Text>
      <Text className="font-sans text-body text-text-muted">{t("hello.body")}</Text>
    </View>
  );
}
