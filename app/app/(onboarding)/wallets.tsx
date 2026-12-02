import type { WalletRecord } from "@home-money/backend/api";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { Button } from "../../components/button";
import { Screen } from "../../components/screen";
import { Row, SettingsGroup } from "../../components/settings/list";
import { WalletSheet } from "../../components/settings/wallet-sheet";
import {
  useCreateWallet,
  useMyContext,
  useUpdateWallet,
  useWallets,
} from "../../lib/settings-screens/hooks";
import { useHouseholdMoney } from "../../lib/settings-screens/use-money";

/** Step 2: rename the default wallets, add more, set opening balances. */
export default function OnboardingWallets() {
  const { t } = useTranslation();
  const router = useRouter();
  const ctx = useMyContext().data;
  const wallets = useWallets();
  const create = useCreateWallet();
  const update = useUpdateWallet();
  const { currency, format } = useHouseholdMoney();
  const [editing, setEditing] = useState<WalletRecord | null>(null);
  const [open, setOpen] = useState(false);

  const list = wallets.data ?? [];
  return (
    <Screen title={t("mobileOnboarding.wallets.title")}>
      <Text className="font-sans text-body text-text-muted">
        {t("mobileOnboarding.wallets.body")}
      </Text>
      <SettingsGroup>
        {list.map((w, i) => (
          <Row
            key={w.id}
            label={w.name}
            hint={t(`mobileSettings.walletKind.${w.kind}`)}
            value={format(w.openingBalanceMinor)}
            last={i === list.length - 1}
            onPress={() => {
              setEditing(w);
              setOpen(true);
            }}
          />
        ))}
        {list.length === 0 ? (
          <Text className="p-4 font-sans text-body text-text-muted">
            {wallets.isPending ? t("mobile.common.loading") : t("mobileOnboarding.wallets.none")}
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
        label={t("mobileOnboarding.continue")}
        onPress={() => router.push("/(onboarding)/done")}
      />
      <WalletSheet
        visible={open}
        wallet={editing}
        currency={currency}
        onClose={() => setOpen(false)}
        onSave={(v) =>
          editing
            ? update.mutate({ id: editing.id, patch: v })
            : create.mutate({ ...v, memberId: ctx?.member.id ?? null })
        }
      />
    </Screen>
  );
}
