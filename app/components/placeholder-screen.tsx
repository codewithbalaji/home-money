import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { Screen } from "./screen";

export function PlaceholderScreen({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <Screen title={title}>
      <Text className="font-sans text-body text-text-muted">{t("mobile.common.comingSoon")}</Text>
    </Screen>
  );
}
