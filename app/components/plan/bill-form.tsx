import type { BillRecord } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import { makeBillSchema } from "@home-money/backend/schemas";
import type { BillFrequency } from "@home-money/backend/supabase";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { defaultNextDue } from "../../lib/plan/bills";
import { fieldErrors, planErrorKey } from "../../lib/plan/forms";
import { useDebts, useDeleteBill, usePlanRef, useSaveBill } from "../../lib/plan/hooks";
import { useSettings } from "../../lib/settings";
import { Button } from "../button";
import { TextField } from "../text-field";
import { ConfirmSheet } from "./confirm-sheet";
import { AmountField, DateField, SelectField, SwitchRow } from "./fields";

const FREQUENCIES: BillFrequency[] = ["monthly", "bimonthly", "quarterly", "yearly", "once"];

/** Add / edit a bill. Validated with the shared zod schema; amounts keep paise. */
export function BillForm({ bill }: { bill?: BillRecord }) {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);
  const ref = usePlanRef();
  const debts = useDebts();
  const save = useSaveBill();
  const remove = useDeleteBill();

  const [name, setName] = useState(bill?.name ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(bill?.categoryId ?? null);
  const [amount, setAmount] = useState(bill ? fromMinor(bill.amountMinor, currency) : "");
  const [variable, setVariable] = useState(bill?.isAmountVariable ?? false);
  const [frequency, setFrequency] = useState<BillFrequency>(bill?.frequency ?? "monthly");
  const [dueDay, setDueDay] = useState(String(bill?.dueDay ?? new Date().getDate()));
  const [nextDue, setNextDue] = useState<string | null>(bill?.nextDueOn ?? null);
  const [walletId, setWalletId] = useState<string | null>(bill?.defaultWalletId ?? null);
  const [debtId, setDebtId] = useState<string | null>(bill?.debtId ?? null);
  const [remind, setRemind] = useState(String(bill?.remindDaysBefore ?? 3));
  const [active, setActive] = useState(bill?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const dayNum = dueDay.trim() === "" ? Number.NaN : Number(dueDay);
  const effectiveNext = nextDue ?? defaultNextDue(today, Number.isFinite(dayNum) ? dayNum : 1);

  const submit = async () => {
    const parsed = makeBillSchema(currency).safeParse({
      name,
      categoryId,
      amount,
      isAmountVariable: variable,
      frequency,
      dueDay: dayNum,
      nextDueOn: effectiveNext,
      defaultWalletId: walletId,
      debtId,
      remindDaysBefore: remind.trim() === "" ? 3 : Number(remind),
      isActive: active,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues, t));
      return;
    }
    setErrors({});
    setFailed(null);
    const v = parsed.data;
    try {
      await save.mutateAsync({
        ...(bill ? { id: bill.id } : {}),
        input: {
          name: v.name,
          categoryId: v.categoryId,
          amountMinor: v.amount,
          isAmountVariable: v.isAmountVariable,
          frequency: v.frequency,
          dueDay: v.dueDay,
          nextDueOn: v.nextDueOn,
          defaultWalletId: v.defaultWalletId ?? null,
          debtId: v.debtId ?? null,
          remindDaysBefore: v.remindDaysBefore,
          isActive: v.isActive,
        },
      });
      router.back();
    } catch (e) {
      setFailed(t(planErrorKey(e)));
    }
  };

  const onDelete = async () => {
    if (!bill) return;
    try {
      await remove.mutateAsync(bill.id);
      setConfirmDelete(false);
      router.back();
    } catch (e) {
      setConfirmDelete(false);
      setFailed(t(planErrorKey(e)));
    }
  };

  return (
    <View className="gap-4">
      <TextField
        label={t("mobilePlan.form.name")}
        value={name}
        onChangeText={setName}
        error={errors.name}
        maxLength={80}
      />
      <SelectField
        label={t("mobilePlan.form.category")}
        options={ref.data.expenseCategories.map((c) => ({ value: c.id, label: c.name }))}
        value={categoryId}
        onChange={setCategoryId}
        placeholder={t("mobilePlan.form.choose")}
        error={errors.categoryId}
      />
      <AmountField
        label={variable ? t("mobilePlan.bill.expectedAmount") : t("mobilePlan.form.amount")}
        value={amount}
        onChange={setAmount}
        error={errors.amount}
      />
      <SwitchRow
        label={t("mobilePlan.bill.variable")}
        hint={t("mobilePlan.bill.variableHint")}
        value={variable}
        onChange={setVariable}
      />
      <SelectField
        label={t("mobilePlan.bill.frequency")}
        options={FREQUENCIES.map((f) => ({ value: f, label: t(`mobilePlan.bill.freq.${f}`) }))}
        value={frequency}
        onChange={(f) => f && setFrequency(f)}
      />
      <TextField
        label={t("mobilePlan.bill.dueDay")}
        value={dueDay}
        onChangeText={(v) => setDueDay(v.replace(/[^0-9]/g, ""))}
        keyboardType="number-pad"
        maxLength={2}
        error={errors.dueDay}
      />
      <DateField
        label={t("mobilePlan.bill.nextDue")}
        value={effectiveNext}
        today={today}
        onChange={setNextDue}
        error={errors.nextDueOn}
      />
      <SelectField
        label={t("mobilePlan.bill.defaultWallet")}
        options={ref.data.wallets.map((w) => ({ value: w.id, label: w.label }))}
        value={walletId}
        onChange={setWalletId}
        clearLabel={t("mobilePlan.form.none")}
        placeholder={t("mobilePlan.form.none")}
      />
      <SelectField
        label={t("mobilePlan.bill.linkedDebt")}
        options={(debts.data ?? [])
          .filter((d) => d.status === "active" || d.debtId === debtId)
          .map((d) => ({ value: d.debtId, label: d.name }))}
        value={debtId}
        onChange={setDebtId}
        clearLabel={t("mobilePlan.form.none")}
        placeholder={t("mobilePlan.form.none")}
      />
      <TextField
        label={t("mobilePlan.bill.remind")}
        value={remind}
        onChangeText={(v) => setRemind(v.replace(/[^0-9]/g, ""))}
        keyboardType="number-pad"
        maxLength={2}
        error={errors.remindDaysBefore}
      />
      <SwitchRow label={t("mobilePlan.form.active")} value={active} onChange={setActive} />
      {failed ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {failed}
        </Text>
      ) : null}
      <Button label={t("mobile.common.save")} onPress={submit} loading={save.isPending} />
      {bill ? (
        <Button
          label={t("mobilePlan.bill.delete")}
          variant="secondary"
          onPress={() => setConfirmDelete(true)}
        />
      ) : null}
      <ConfirmSheet
        visible={confirmDelete}
        title={t("mobilePlan.bill.delete")}
        message={t("mobilePlan.bill.deleteBody")}
        confirmLabel={t("mobilePlan.bill.delete")}
        loading={remove.isPending}
        onConfirm={onDelete}
        onClose={() => setConfirmDelete(false)}
      />
    </View>
  );
}
