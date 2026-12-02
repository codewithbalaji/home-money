import { categoryColors } from "@home-money/backend/design";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { Button } from "../../../components/button";
import { MemberAvatar } from "../../../components/member-avatar";
import { DeleteAccountSheet } from "../../../components/settings/delete-account-sheet";
import { EditRow } from "../../../components/settings/edit-sheet";
import { Row, SettingsGroup } from "../../../components/settings/list";
import { SubScreen } from "../../../components/settings/sub-screen";
import { Sheet } from "../../../components/sheet";
import { TextField } from "../../../components/text-field";
import { useToast } from "../../../components/toast";
import { useAuth } from "../../../lib/auth/auth-provider";
import { MIN_PASSWORD_LENGTH } from "../../../lib/auth/schemas";
import { changePassword, signOutEverywhere } from "../../../lib/settings-screens/account";
import { settingsErrorKey } from "../../../lib/settings-screens/errors";
import { useMyContext, useUpdateMember } from "../../../lib/settings-screens/hooks";
import { MEMBER_COLORS } from "../../../lib/settings-screens/options";

export default function Profile() {
  const { t } = useTranslation();
  const toast = useToast();
  const { session, signOut } = useAuth();
  const me = useMyContext().data?.member;
  const update = useUpdateMember();
  const qc = useQueryClient();
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!me) {
    return (
      <SubScreen title={t("mobileSettings.profile.title")}>
        <Text className="font-sans text-body text-text-muted">{t("mobile.common.loading")}</Text>
      </SubScreen>
    );
  }
  const onError = (e: unknown) => toast.show({ message: t(settingsErrorKey(e)) });
  const save = (patch: Parameters<typeof update.mutate>[0]["patch"]) =>
    update.mutate({ id: me.id, patch }, { onError });

  const submitPassword = async () => {
    if (pw.length < MIN_PASSWORD_LENGTH) {
      return setPwError(t("mobile.auth.errors.passwordShort", { min: MIN_PASSWORD_LENGTH }));
    }
    if (pw !== confirm) return setPwError(t("mobile.auth.errors.passwordMismatch"));
    setBusy(true);
    try {
      await changePassword(pw);
      setPwOpen(false);
      setPw("");
      setConfirm("");
      toast.show({ message: t("mobileSettings.profile.passwordChanged") });
    } catch {
      setPwError(t("mobileSettings.errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SubScreen title={t("mobileSettings.profile.title")}>
      <View className="items-center gap-2">
        <MemberAvatar name={me.display_name} emoji={me.avatar_emoji} size={40} />
      </View>
      <SettingsGroup>
        <EditRow
          label={t("mobileSettings.profile.displayName")}
          value={me.display_name}
          onSave={(displayName) => save({ displayName })}
          testID="profile-name"
        />
        <EditRow
          label={t("mobileSettings.profile.avatar")}
          value={me.avatar_emoji ?? ""}
          display={me.avatar_emoji ?? t("mobileSettings.profile.noAvatar")}
          allowEmpty
          validate={(v) => (v.length > 8 ? t("mobileSettings.profile.avatarInvalid") : null)}
          onSave={(v) => save({ avatarEmoji: v === "" ? null : v })}
          hint={t("mobileSettings.profile.avatarHint")}
        />
        <View className="min-h-14 justify-center gap-2 px-4 py-3">
          <Text className="font-sans text-body text-text">{t("mobileSettings.profile.color")}</Text>
          <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
            {MEMBER_COLORS.map((c, i) => {
              const selected = me.color === c;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityLabel={t("mobileSettings.profile.colorN", { n: i + 1 })}
                  accessibilityState={{ selected }}
                  onPress={() => save({ color: c })}
                  className={`h-12 w-12 items-center justify-center rounded-full border-2 ${
                    selected ? "border-text" : "border-transparent"
                  }`}
                >
                  <View
                    className="h-8 w-8 rounded-full"
                    style={{ backgroundColor: categoryColors[c] }}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </SettingsGroup>

      <SettingsGroup title={t("mobileSettings.profile.account")}>
        <Row
          label={t("mobileSettings.profile.email")}
          value={session?.user.email ?? ""}
          chevron={false}
        />
        <Row
          label={t("mobileSettings.profile.changePassword")}
          onPress={() => setPwOpen(true)}
          last
        />
      </SettingsGroup>
      <View className="gap-3">
        <Button variant="secondary" label={t("mobile.auth.signOut")} onPress={signOut} />
        <Button
          variant="ghost"
          label={t("mobileSettings.profile.signOutAll")}
          onPress={async () => {
            try {
              await signOutEverywhere();
              qc.clear();
            } catch (e) {
              onError(e);
            }
          }}
        />
      </View>
      <Button
        variant="ghost"
        label={t("mobileP4.deleteAccount.row")}
        onPress={() => setDeleteOpen(true)}
      />
      <DeleteAccountSheet
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={async () => {
          setDeleteOpen(false);
          await signOut();
        }}
      />

      <Sheet
        visible={pwOpen}
        onClose={() => setPwOpen(false)}
        title={t("mobileSettings.profile.changePassword")}
      >
        <View className="gap-4 pb-2">
          <TextField
            label={t("mobileSettings.profile.newPassword")}
            value={pw}
            onChangeText={(v) => {
              setPw(v);
              setPwError(null);
            }}
            secureTextEntry
            autoComplete="new-password"
          />
          <TextField
            label={t("mobile.auth.confirmPassword")}
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              setPwError(null);
            }}
            secureTextEntry
            autoComplete="new-password"
            error={pwError ?? undefined}
          />
          <Button label={t("mobile.common.save")} onPress={submitPassword} loading={busy} />
        </View>
      </Sheet>
    </SubScreen>
  );
}
