import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { JoinForm } from "../../components/onboarding/join-form";
import { Screen } from "../../components/screen";
import { useAuth } from "../../lib/auth/auth-provider";
import { defaultDisplayName } from "../../lib/settings-screens/onboarding";

/** Signed in, no household yet: enter an invite code. */
export default function OnboardingJoin() {
  const { t } = useTranslation();
  const { session } = useAuth();
  return (
    <Screen title={t("mobileOnboarding.join.title")}>
      <Text className="font-sans text-body text-text-muted">{t("mobileOnboarding.join.body")}</Text>
      <JoinForm defaultName={defaultDisplayName(session?.user)} />
    </Screen>
  );
}
