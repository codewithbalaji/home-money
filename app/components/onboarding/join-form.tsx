import { joinHousehold } from "@home-money/backend/api";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { useAuth } from "../../lib/auth/auth-provider";
import { api } from "../../lib/settings-screens/client";
import { KEYS } from "../../lib/settings-screens/hooks";
import {
  INVITE_CODE_LENGTH,
  isCompleteInviteCode,
  normalizeInviteCode,
  onboardingErrorKey,
} from "../../lib/settings-screens/onboarding";
import { Button } from "../button";
import { TextField } from "../text-field";

/** 6-character invite code + display name. Shared by (auth)/join and (onboarding)/join. */
export function JoinForm({ defaultName = "" }: { defaultName?: string }) {
  const { t } = useTranslation();
  const { refreshMember } = useAuth();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const complete = isCompleteInviteCode(code);
  const ready = complete && name.trim().length > 0;
  const codeHint =
    code.length > 0 && !complete
      ? t("mobileOnboarding.join.codeProgress", { count: code.length, total: INVITE_CODE_LENGTH })
      : undefined;

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await joinHousehold(api(), code, name.trim());
      await qc.invalidateQueries({ queryKey: KEYS.context });
      await refreshMember(); // the route guard moves a member with a household to the tabs
    } catch (e) {
      setError(t(onboardingErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-4">
      <TextField
        label={t("mobileOnboarding.join.codeLabel")}
        value={code}
        onChangeText={(v) => {
          setCode(normalizeInviteCode(v));
          setError(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={INVITE_CODE_LENGTH + 2}
        placeholder="ABC234"
      />
      {codeHint ? <Text className="font-sans text-small text-text-muted">{codeHint}</Text> : null}
      <TextField
        label={t("mobileOnboarding.displayName")}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
      />
      {error ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {error}
        </Text>
      ) : null}
      <Button
        label={t("mobileOnboarding.join.submit")}
        onPress={submit}
        disabled={!ready}
        loading={busy}
      />
    </View>
  );
}
