import { todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import * as Crypto from "expo-crypto";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { isOffline } from "../../lib/offline/queue";
import { usePlanRef, useRecordPayment } from "../../lib/plan/hooks";
import { useSettings } from "../../lib/settings";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";
import { useToast } from "../toast";
import { DateField, SelectField } from "./fields";
import { SplitFields, useSplit } from "./split-fields";

export interface PayableDebt {
  id: string;
  name: string;
  outstandingMinor: bigint;
  interestRateBps: number | null;
  emiMinor: bigint | null;
}

/** Record a loan payment: amount, principal/interest split, wallet, date. */
export function RecordPaymentSheet({
  debt,
  visible,
  onClose,
}: {
  debt: PayableDebt;
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={debt.name}>
      {visible ? <Body debt={debt} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Body({ debt, onClose }: { debt: PayableDebt; onClose: () => void }) {
  const { t } = useTranslation();
  const settings = useSettings();
  const toast = useToast();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);
  const ref = usePlanRef();
  const mutation = useRecordPayment();
  const [walletId, setWalletId] = useState<string | null>(null);
  const [date, setDate] = useState<string>(today);
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const split = useSplit(debt.emiMinor ? fromMinor(debt.emiMinor, currency) : "", {
    currency,
    outstandingMinor: debt.outstandingMinor,
    rateBps: debt.interestRateBps,
  });
  const wallet = walletId ?? settings.me.defaultWalletId ?? ref.data.wallets[0]?.id ?? null;
  const { amount, principal, interest, error } = split.result;
  const valid = amount !== null && principal !== null && interest !== null && !error && !!wallet;

  // One id per sheet: the queue replays the same payload, and the server ignores a second apply.
  const [transactionId] = useState(() => Crypto.randomUUID());

  const submit = async () => {
    if (!valid || amount === null || principal === null || interest === null || !wallet) return;
    setFailed(false);
    const vars = {
      debtId: debt.id,
      walletId: wallet,
      amountMinor: amount,
      principalMinor: principal,
      interestMinor: interest,
      occurredOn: date,
      transactionId,
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    if (isOffline()) {
      mutation.mutate(vars);
      toast.show({ message: t("mobileP4.queued.saved") });
      onClose();
      return;
    }
    try {
      await mutation.mutateAsync(vars);
      toast.show({
        message: t("mobilePlan.payment.done", {
          amount: settings.money(amount, { ignoreHide: true }),
        }),
      });
      onClose();
    } catch {
      setFailed(true);
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 pb-2">
      <TextField
        label={t("mobilePlan.form.amount")}
        value={split.amountText}
        onChangeText={(v) => split.setAmountText(v.replace(/[^0-9.]/g, ""))}
        keyboardType="decimal-pad"
        inputMode="decimal"
      />
      <SplitFields split={split} />
      <SelectField
        label={t("mobilePlan.form.wallet")}
        options={ref.data.wallets.map((w) => ({ value: w.id, label: w.label }))}
        value={wallet}
        onChange={setWalletId}
      />
      <DateField
        label={t("mobilePlan.form.paidOn")}
        value={date}
        today={today}
        onChange={(d) => setDate(d ?? today)}
      />
      <TextField
        label={t("mobilePlan.form.note")}
        value={note}
        onChangeText={setNote}
        maxLength={200}
      />
      {failed ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {t("mobilePlan.errors.save")}
        </Text>
      ) : null}
      <View>
        <Button
          label={t("mobilePlan.payment.confirm")}
          onPress={submit}
          disabled={!valid}
          loading={mutation.isPending}
        />
      </View>
    </ScrollView>
  );
}
