import { Link } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { JoinForm } from "../../components/onboarding/join-form";
import { Screen } from "../../components/screen";
import { useAuth } from "../../lib/auth/auth-provider";
import { defaultDisplayName } from "../../lib/settings-screens/onboarding";

/**
 * Invite-code entry. Joining needs an account, so a signed-out visitor is asked to sign up first;
 * a signed-in user without a household reaches the same form via (onboarding)/join.
 */
export default function Join() {
  const { t } = useTranslation();
  const { session } = useAuth();
  return (
    <Screen title={t("mobileOnboarding.join.title")}>
      <Text className="font-sans text-body text-text-muted">{t("mobileOnboarding.join.body")}</Text>
      {session ? (
        <JoinForm defaultName={defaultDisplayName(session.user)} />
      ) : (
        <>
          <Text className="font-sans text-body text-text">
            {t("mobileOnboarding.join.needAccount")}
          </Text>
          <Link href="/sign-up" className="font-inter-medium text-body text-primary">
            {t("mobile.auth.signUp")}
          </Link>
        </>
      )}
    </Screen>
  );
}
