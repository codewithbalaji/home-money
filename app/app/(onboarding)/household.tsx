import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { Button } from "../../components/button";
import { Screen } from "../../components/screen";
import { useAuth } from "../../lib/auth/auth-provider";

/** Placeholder: create-or-join household comes from the data-screens agent. */
export default function HouseholdOnboarding() {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  return (
    <Screen title={t("mobile.onboarding.householdTitle")}>
      <Text className="font-sans text-body text-text-muted">
        {t("mobile.onboarding.householdBody")}
      </Text>
      <Button variant="secondary" label={t("mobile.auth.signOut")} onPress={signOut} />
    </Screen>
  );
}
