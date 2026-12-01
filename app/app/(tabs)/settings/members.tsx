import type { MemberRecord } from "@home-money/backend/api";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Share, Text, View } from "react-native";
import { Button } from "../../../components/button";
import { MemberAvatar } from "../../../components/member-avatar";
import { AdminScreen } from "../../../components/settings/admin-gate";
import { EditSheet } from "../../../components/settings/edit-sheet";
import { Note, SettingsGroup, SwitchRow } from "../../../components/settings/list";
import { Sheet } from "../../../components/sheet";
import { useToast } from "../../../components/toast";
import { settingsErrorKey } from "../../../lib/settings-screens/errors";
import {
  useAddManagedMember,
  useCreateInvite,
  useMembers,
  useMyContext,
  useUpdateMember,
} from "../../../lib/settings-screens/hooks";
import { formatInviteCode } from "../../../lib/settings-screens/onboarding";

export default function Members() {
  const { t } = useTranslation();
  return (
    <AdminScreen title={t("mobileSettings.members.title")}>
      <MembersBody />
    </AdminScreen>
  );
}

function MembersBody() {
  const { t } = useTranslation();
  const toast = useToast();
  const me = useMyContext().data?.member.id;
  const members = useMembers();
  const update = useUpdateMember();
  const add = useAddManagedMember();
  const invite = useCreateInvite();
  const [selected, setSelected] = useState<MemberRecord | null>(null);
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const onError = (e: unknown) => toast.show({ message: t(settingsErrorKey(e)) });
  const list = members.data ?? [];
  // Re-read the selected member from the list so the sheet reflects optimistic refetches.
  const current = selected ? (list.find((m) => m.id === selected.id) ?? selected) : null;

  return (
    <>
      <SettingsGroup>
        {list.map((m, i) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            accessibilityLabel={`${m.displayName}, ${t(`mobileSettings.members.role.${m.role}`)}`}
            onPress={() => setSelected(m)}
            className={`min-h-14 flex-row items-center gap-3 px-4 py-2 active:bg-surface-muted ${
              i === list.length - 1 ? "" : "border-b border-border"
            }`}
          >
            <MemberAvatar name={m.displayName} emoji={m.avatarEmoji} size={40} />
            <View className="flex-1">
              <Text
                className={`font-sans text-body ${m.isActive ? "text-text" : "text-text-muted"}`}
              >
                {m.displayName}
              </Text>
              <Text className="font-sans text-small text-text-muted">
                {[
                  t(`mobileSettings.members.role.${m.role}`),
                  m.hasLogin ? null : t("mobileSettings.members.managed"),
                  m.isActive ? null : t("mobileSettings.members.inactive"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
          </Pressable>
        ))}
        {list.length === 0 ? (
          <Text className="p-4 font-sans text-body text-text-muted">
            {t("mobile.common.loading")}
          </Text>
        ) : null}
      </SettingsGroup>

      <View className="gap-3">
        <Button
          label={t("mobileSettings.members.invite")}
          loading={invite.isPending}
          onPress={() => invite.mutate(undefined, { onSuccess: setCode, onError })}
        />
        <Button
          variant="secondary"
          label={t("mobileSettings.members.addManaged")}
          onPress={() => setAdding(true)}
        />
      </View>
      <Note>{t("mobileSettings.members.note")}</Note>

      <Sheet
        visible={current !== null}
        onClose={() => setSelected(null)}
        title={current?.displayName}
      >
        {current ? (
          <View className="pb-2">
            <SettingsGroup>
              <SwitchRow
                label={t("mobileSettings.members.makeAdmin")}
                value={current.role === "admin"}
                disabled={current.id === me}
                onValueChange={(v) =>
                  update.mutate(
                    { id: current.id, patch: { role: v ? "admin" : "member" } },
                    { onError },
                  )
                }
                testID="member-admin-switch"
              />
              <SwitchRow
                label={t("mobileSettings.members.active")}
                hint={
                  current.id === me
                    ? t("mobileSettings.members.selfNote")
                    : t("mobileSettings.members.activeHint")
                }
                value={current.isActive}
                disabled={current.id === me}
                onValueChange={(v) =>
                  update.mutate({ id: current.id, patch: { isActive: v } }, { onError })
                }
                last
              />
            </SettingsGroup>
          </View>
        ) : null}
      </Sheet>

      <EditSheet
        visible={adding}
        title={t("mobileSettings.members.addManaged")}
        label={t("mobileSettings.members.managedName")}
        initial=""
        onClose={() => setAdding(false)}
        onSave={(name) => add.mutate(name, { onError })}
      />

      <Sheet
        visible={code !== null}
        onClose={() => setCode(null)}
        title={t("mobileSettings.members.inviteTitle")}
      >
        {code ? (
          <View className="items-center gap-4 pb-2">
            <Text selectable className="font-inter-semibold text-hero text-text">
              {formatInviteCode(code)}
            </Text>
            <Text className="font-sans text-small text-text-muted">
              {t("mobileOnboarding.done.validity")}
            </Text>
            <View className="w-full gap-3">
              <Button
                label={t("mobileOnboarding.done.share")}
                onPress={() =>
                  Share.share({ message: t("mobileOnboarding.done.shareMessage", { code }) })
                }
              />
              <Button
                variant="secondary"
                label={t("mobileOnboarding.done.copy")}
                onPress={async () => {
                  await Clipboard.setStringAsync(code);
                  toast.show({ message: t("mobileSettings.members.copied") });
                }}
              />
            </View>
          </View>
        ) : null}
      </Sheet>
    </>
  );
}
