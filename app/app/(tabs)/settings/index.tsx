import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { Button } from "../../../components/button";
import { MemberAvatar } from "../../../components/member-avatar";
import { Screen } from "../../../components/screen";
import { DeletionBanner } from "../../../components/settings/deletion-banner";
import { Row, SettingsGroup } from "../../../components/settings/list";
import { useAuth } from "../../../lib/auth/auth-provider";
import { useIsAdmin } from "../../../lib/settings-screens/hooks";

type Href = Parameters<ReturnType<typeof useRouter>["push"]>[0];

export default function Settings() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signOut } = useAuth();
  const { isAdmin, context } = useIsAdmin();
  const go = (path: string) => () => router.push(`/settings/${path}` as Href);
  const me = context?.member;

  return (
    <Screen title={t("mobile.settings.title")}>
      <DeletionBanner />
      {me ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobileSettings.index.profileLabel", { name: me.display_name })}
          onPress={go("profile")}
          className="min-h-16 flex-row items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 active:bg-surface-muted"
        >
          <MemberAvatar name={me.display_name} emoji={me.avatar_emoji} size={40} />
          <View className="flex-1">
            <Text className="font-inter-medium text-body text-text">{me.display_name}</Text>
            <Text className="font-sans text-small text-text-muted">
              {context?.household.name}
              {" · "}
              {t(`mobileSettings.members.role.${me.role}`)}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <SettingsGroup title={t("mobileSettings.index.me")}>
        <Row
          label={t("mobileSettings.preferences.title")}
          onPress={go("preferences")}
          testID="row-preferences"
        />
        <Row label={t("mobileSettings.notifications.title")} onPress={go("notifications")} last />
      </SettingsGroup>

      <SettingsGroup title={t("mobileSettings.index.household")}>
        {isAdmin ? (
          <>
            <Row
              label={t("mobileSettings.household.title")}
              onPress={go("household")}
              testID="row-household"
            />
            <Row
              label={t("mobileSettings.members.title")}
              onPress={go("members")}
              testID="row-members"
            />
          </>
        ) : null}
        <Row label={t("mobileSettings.wallets.title")} onPress={go("wallets")} />
        <Row label={t("mobileSettings.categories.title")} onPress={go("categories")} />
        <Row
          label={t("mobileSettings.assets.title")}
          value={t("mobileSettings.common.comingSoon")}
          onPress={go("assets")}
          last
        />
      </SettingsGroup>

      <Button variant="secondary" label={t("mobile.auth.signOut")} onPress={signOut} />
    </Screen>
  );
}
