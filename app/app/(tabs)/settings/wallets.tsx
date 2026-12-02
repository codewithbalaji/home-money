import type { WalletRecord } from "@home-money/backend/api";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { Button } from "../../../components/button";
import { BalanceCheckSheet } from "../../../components/settings/balance-check-sheet";
import { SettingsGroup } from "../../../components/settings/list";
import { SubScreen } from "../../../components/settings/sub-screen";
import { WalletSheet } from "../../../components/settings/wallet-sheet";
import { useToast } from "../../../components/toast";
import { useSettings } from "../../../lib/settings";
import { settingsErrorKey } from "../../../lib/settings-screens/errors";
import {
  useCreateWallet,
  useMyContext,
  useUpdateWallet,
  useWalletBalances,
} from "../../../lib/settings-screens/hooks";
import { useHouseholdMoney } from "../../../lib/settings-screens/use-money";

export default function Wallets() {
  const { t } = useTranslation();
  const toast = useToast();
  const settings = useSettings();
  const ctx = useMyContext().data;
  const isAdmin = ctx?.member.role === "admin";
  const balances = useWalletBalances();
  const create = useCreateWallet();
  const update = useUpdateWallet();
  const { currency } = useHouseholdMoney();
  const [editing, setEditing] = useState<WalletRecord | null>(null);
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);

  const onError = (e: unknown) => toast.show({ message: t(settingsErrorKey(e)) });
  // Everyone edits their own wallets; admins edit all (RLS enforces the same).
  const rows = (balances.data ?? []).filter((w) => !w.isArchived);
  const canEdit = (memberId: string | null) => isAdmin || memberId === ctx?.member.id;
  const asRecord = (w: (typeof rows)[number]): WalletRecord => ({
    id: w.walletId,
    memberId: w.memberId,
    name: w.name,
    kind: w.kind,
    openingBalanceMinor: w.openingBalanceMinor,
    isArchived: w.isArchived,
  });

  return (
    <SubScreen title={t("mobileSettings.wallets.title")}>
      <SettingsGroup>
        {rows.map((w, i) => (
          <Pressable
            key={w.walletId}
            accessibilityRole="button"
            accessibilityLabel={`${w.name}, ${settings.money(w.balanceMinor, { ignoreHide: false })}`}
            disabled={!canEdit(w.memberId)}
            onPress={() => {
              setEditing(asRecord(w));
              setOpen(true);
            }}
            className={`min-h-14 flex-row items-center gap-3 px-4 py-2 active:bg-surface-muted ${
              i === rows.length - 1 ? "" : "border-b border-border"
            }`}
          >
            <View className="flex-1">
              <Text className="font-sans text-body text-text">{w.name}</Text>
              <Text className="font-sans text-small text-text-muted">
                {t(`mobileSettings.walletKind.${w.kind}`)}
              </Text>
            </View>
            <Text className="font-inter-medium text-body text-text">
              {settings.money(w.balanceMinor)}
            </Text>
          </Pressable>
        ))}
        {rows.length === 0 ? (
          <Text className="p-4 font-sans text-body text-text-muted">
            {balances.isPending ? t("mobile.common.loading") : t("mobileSettings.wallets.none")}
          </Text>
        ) : null}
      </SettingsGroup>
      <Button
        variant="secondary"
        label={t("mobileSettings.wallets.add")}
        onPress={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <Button
        variant="secondary"
        label={t("mobileReports.balanceCheck.title")}
        onPress={() => setChecking(true)}
        disabled={rows.filter((w) => canEdit(w.memberId)).length === 0}
      />
      <BalanceCheckSheet
        visible={checking}
        wallets={rows
          .filter((w) => canEdit(w.memberId))
          .map((w) => ({ id: w.walletId, name: w.name }))}
        currency={currency}
        onClose={() => setChecking(false)}
      />

      <WalletSheet
        visible={open}
        wallet={editing}
        currency={currency}
        onClose={() => setOpen(false)}
        onArchive={
          editing
            ? () => update.mutate({ id: editing.id, patch: { isArchived: true } }, { onError })
            : undefined
        }
        onSave={(v) =>
          editing
            ? update.mutate({ id: editing.id, patch: v }, { onError })
            : create.mutate({ ...v, memberId: ctx?.member.id ?? null }, { onError })
        }
      />
    </SubScreen>
  );
}
