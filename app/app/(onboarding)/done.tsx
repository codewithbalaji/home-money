import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Share, Text, View } from "react-native";
import { Button } from "../../components/button";
import { Screen } from "../../components/screen";
import { useToast } from "../../components/toast";
import { useAuth } from "../../lib/auth/auth-provider";
import { KEYS, useCreateInvite } from "../../lib/settings-screens/hooks";
import { formatInviteCode } from "../../lib/settings-screens/onboarding";

/** Step 3: share the invite code, then enter the app (the route guard takes over). */
export default function OnboardingDone() {
  const { t } = useTranslation();
  const { refreshMember } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const invite = useCreateInvite();
  const [code, setCode] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    invite.mutate(undefined, { onSuccess: setCode });
  }, [invite]);

  const share = () =>
    code ? Share.share({ message: t("mobileOnboarding.done.shareMessage", { code }) }) : undefined;
  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    toast.show({ message: t("mobileSettings.members.copied") });
  };
  const finish = async () => {
    await qc.invalidateQueries({ queryKey: KEYS.context });
    await refreshMember();
  };

  return (
    <Screen title={t("mobileOnboarding.done.title")}>
      <Text className="font-sans text-body text-text-muted">{t("mobileOnboarding.done.body")}</Text>
      <View className="items-center gap-2 rounded-card border border-border bg-surface p-6">
        <Text className="font-sans text-small text-text-muted">
          {t("mobileOnboarding.done.codeLabel")}
        </Text>
        <Text
          accessibilityLabel={code ? code.split("").join(" ") : undefined}
          selectable
          className="font-inter-semibold text-hero text-text"
        >
          {code ? formatInviteCode(code) : invite.isError ? "—" : "···"}
        </Text>
        <Text className="font-sans text-small text-text-muted">
          {t("mobileOnboarding.done.validity")}
        </Text>
      </View>
      {invite.isError ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {t("mobileOnboarding.done.inviteFailed")}
        </Text>
      ) : null}
      <View className="gap-3">
        <Button label={t("mobileOnboarding.done.share")} onPress={share} disabled={!code} />
        <Button
          variant="secondary"
          label={t("mobileOnboarding.done.copy")}
          onPress={copy}
          disabled={!code}
        />
        <Button variant="ghost" label={t("mobileOnboarding.done.finish")} onPress={finish} />
      </View>
    </Screen>
  );
}
