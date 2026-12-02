import { todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import * as Crypto from "expo-crypto";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { isOffline } from "../../lib/offline/queue";
import { dayMonth } from "../../lib/plan/format";
import { useDebts, useMarkBillPaid, usePlanRef } from "../../lib/plan/hooks";
import { parseAmount } from "../../lib/plan/split";
import { useSettings } from "../../lib/settings";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";
import { useToast } from "../toast";
import { DateField, SelectField } from "./fields";
import { SplitFields, useSplit } from "./split-fields";

export interface PayableBill {
  id: string;
  name: string;
  amountMinor: bigint | null;
  isAmountVariable: boolean;
  walletId: string | null;
  debtId: string | null;
}

/** Mark paid: amount prefilled (editable for variable bills), wallet, date, note, EMI split. */
export function MarkPaidSheet({
  bill,
  onClose,
}: {
  bill: PayableBill | null;
  onClose: () => void;
}) {
  return (
    <Sheet visible={!!bill} onClose={onClose} title={bill?.name}>
      {bill ? <Body key={bill.id} bill={bill} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Body({ bill, onClose }: { bill: PayableBill; onClose: () => void }) {
  const { t } = useTranslation();
  const settings = useSettings();
  const toast = useToast();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);
  const ref = usePlanRef();
  const debts = useDebts();
  const debt = bill.debtId ? debts.data?.find((d) => d.debtId === bill.debtId) : undefined;
  const mutation = useMarkBillPaid();

  const [walletId, setWalletId] = useState<string | null>(null);
  const [date, setDate] = useState<string>(today);
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const split = useSplit(bill.amountMinor ? fromMinor(bill.amountMinor, currency) : "", {
    currency,
    outstandingMinor: debt?.outstandingMinor ?? 0n,
    rateBps: debt?.interestRateBps ?? null,
  });
  const wallet =
    walletId ?? bill.walletId ?? settings.me.defaultWalletId ?? ref.data.wallets[0]?.id ?? null;
  const amount = parseAmount(split.amountText, currency);
  const withSplit = !!bill.debtId && !!debt;
  const valid = amount !== null && amount > 0n && !!wallet && (!withSplit || !split.result.error);

  // One id per sheet: the queue replays the same payload, and the server ignores a second apply.
  const [transactionId] = useState(() => Crypto.randomUUID());

  const submit = async () => {
    if (!valid || amount === null || !wallet) return;
    setFailed(false);
    const vars = {
      billId: bill.id,
      opts: {
        amountMinor: amount,
        walletId: wallet,
        occurredOn: date,
        transactionId,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(withSplit && split.result.principal !== null && split.result.interest !== null
          ? { principalMinor: split.result.principal, interestMinor: split.result.interest }
          : {}),
      },
    };
    if (isOffline()) {
      // Queued: replays in order when the connection is back (see lib/offline).
      mutation.mutate(vars);
      toast.show({ message: t("mobileP4.queued.saved") });
      onClose();
      return;
    }
    try {
      const r = await mutation.mutateAsync(vars);
      toast.show({
        message: r.isActive
          ? t("mobilePlan.markPaid.doneNext", {
              name: bill.name,
              date: dayMonth(r.nextDueOn, settings.prefs.locale),
            })
          : t("mobilePlan.markPaid.doneOnce", { name: bill.name }),
      });
      onClose();
    } catch {
      setFailed(true);
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 pb-2">
      {bill.isAmountVariable ? (
        <Text className="font-sans text-small text-text-muted">
          {t("mobilePlan.markPaid.variableHint")}
        </Text>
      ) : null}
      <TextField
        label={t("mobilePlan.form.amount")}
        value={split.amountText}
        onChangeText={(v) => split.setAmountText(v.replace(/[^0-9.]/g, ""))}
        keyboardType="decimal-pad"
        inputMode="decimal"
        error={split.amountText && amount === null ? t("validation.amount.invalid") : undefined}
      />
      {withSplit ? <SplitFields split={split} /> : null}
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
          label={t("mobilePlan.markPaid.confirm")}
          onPress={submit}
          disabled={!valid}
          loading={mutation.isPending}
        />
      </View>
    </ScrollView>
  );
}
