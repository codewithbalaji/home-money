import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { Screen } from "../../../components/screen";
import { useAuth } from "../../../lib/auth/auth-provider";

export default function Settings() {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  return (
    <Screen title={t("mobile.settings.title")}>
      <Button variant="secondary" label={t("mobile.auth.signOut")} onPress={signOut} />
    </Screen>
  );
}
