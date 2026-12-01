import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { Screen } from "../../components/screen";

/** Placeholder: invite-code entry (join_household RPC) comes next. */
export default function Join() {
  const { t } = useTranslation();
  return (
    <Screen title={t("mobile.auth.join.title")}>
      <Text className="font-sans text-body text-text-muted">{t("mobile.auth.join.body")}</Text>
    </Screen>
  );
}
