import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { useIsAdmin } from "../../lib/settings-screens/hooks";
import { SubScreen } from "./sub-screen";

/** Renders `children` for admins; everyone else sees a short explanation. */
export function AdminScreen({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { isAdmin, loading } = useIsAdmin();
  if (loading) {
    return (
      <SubScreen title={title}>
        <Text className="font-sans text-body text-text-muted">{t("mobile.common.loading")}</Text>
      </SubScreen>
    );
  }
  if (!isAdmin) {
    return (
      <SubScreen title={title}>
        <Text accessibilityRole="alert" className="font-sans text-body text-text">
          {t("mobileSettings.common.adminOnly")}
        </Text>
      </SubScreen>
    );
  }
  return <SubScreen title={title}>{children}</SubScreen>;
}
