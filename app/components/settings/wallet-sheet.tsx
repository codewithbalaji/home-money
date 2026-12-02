import type { WalletRecord } from "@home-money/backend/api";
import { fromMinor } from "@home-money/backend/money";
import type { WalletKind } from "@home-money/backend/supabase";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { WALLET_KINDS } from "../../lib/settings-screens/options";
import { parseAmount } from "../../lib/settings-screens/use-money";
import { Button } from "../button";
import { SegmentedControl } from "../segmented-control";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";

export interface WalletFormValue {
  name: string;
  kind: WalletKind;
  openingBalanceMinor: bigint;
}

/** Add or edit a wallet: name, kind, opening balance (in the household currency). */
export function WalletSheet({
  visible,
  wallet,
  currency,
  onSave,
  onClose,
  onArchive,
}: {
  visible: boolean;
  wallet: WalletRecord | null;
  currency: string;
  onSave: (v: WalletFormValue) => void;
  onClose: () => void;
  onArchive?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<WalletKind>("bank");
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});

  useEffect(() => {
    if (!visible) return;
    setName(wallet?.name ?? "");
    setKind(wallet?.kind ?? "bank");
    setAmount(
      wallet && wallet.openingBalanceMinor !== 0n
        ? fromMinor(wallet.openingBalanceMinor, currency)
        : "",
    );
    setErrors({});
  }, [visible, wallet, currency]);

  const submit = () => {
    const minor = parseAmount(amount, currency);
    const next: typeof errors = {};
    if (!name.trim()) next.name = t("mobileSettings.common.required");
    if (minor === null) next.amount = t("mobileSettings.wallets.amountInvalid");
    setErrors(next);
    if (next.name || minor === null) return;
    onSave({ name: name.trim(), kind, openingBalanceMinor: minor });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={wallet ? t("mobileSettings.wallets.edit") : t("mobileSettings.wallets.add")}
    >
      <View className="gap-4">
        <TextField
          label={t("mobileSettings.wallets.name")}
          value={name}
          onChangeText={setName}
          error={errors.name}
          autoCapitalize="words"
        />
        <SegmentedControl
          options={WALLET_KINDS.map((k) => ({
            value: k,
            label: t(`mobileSettings.walletKind.${k}`),
          }))}
          value={kind}
          onChange={setKind}
        />
        <TextField
          label={t("mobileSettings.wallets.opening", { currency })}
          value={amount}
          onChangeText={setAmount}
          error={errors.amount}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        <Button label={t("mobile.common.save")} onPress={submit} />
        {wallet && onArchive ? (
          <Button
            variant="ghost"
            label={t("mobileSettings.wallets.archive")}
            onPress={() => {
              onArchive();
              onClose();
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
}
