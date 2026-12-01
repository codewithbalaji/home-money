import type { GoalProgress } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import { makeGoalSchema } from "@home-money/backend/schemas";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { fieldErrors, planErrorKey } from "../../lib/plan/forms";
import { monthlyNeeded } from "../../lib/plan/goal";
import { useDebts, useDeleteGoal, useSaveGoal } from "../../lib/plan/hooks";
import { parseAmount } from "../../lib/plan/split";
import { useSettings } from "../../lib/settings";
import { Button } from "../button";
import { TextField } from "../text-field";
import { ConfirmSheet } from "./confirm-sheet";
import { AmountField, DateField, SelectField } from "./fields";

export function GoalForm({ goal }: { goal?: GoalProgress }) {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);
  const debts = useDebts();
  const save = useSaveGoal();
  const remove = useDeleteGoal();

  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? fromMinor(goal.targetMinor, currency) : "");
  const [targetOn, setTargetOn] = useState<string | null>(goal?.targetOn ?? null);
  const [debtId, setDebtId] = useState<string | null>(goal?.debtId ?? null);
  const [saved, setSaved] = useState(
    goal && !goal.debtId ? fromMinor(goal.savedMinor, currency) : "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const targetMinor = parseAmount(target, currency);
  const savedMinor = parseAmount(saved, currency) ?? 0n;
  const preview =
    targetMinor !== null && !debtId
      ? monthlyNeeded(targetMinor - savedMinor, targetOn, today)
      : null;

  const submit = async () => {
    const parsed = makeGoalSchema(currency).safeParse({
      name,
      target,
      targetOn,
      debtId,
      saved: saved.trim() || "0",
      status: goal?.status ?? "active",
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
        ...(goal ? { id: goal.goalId } : {}),
        input: {
          name: v.name,
          targetMinor: v.target,
          targetOn: v.targetOn ?? null,
          debtId: v.debtId ?? null,
          ...(v.debtId ? {} : { savedMinor: v.saved }),
        },
      });
      router.dismissTo(goal ? `/plan/goals/${goal.goalId}` : "/plan/goals");
    } catch (e) {
      setFailed(t(planErrorKey(e)));
    }
  };

  const onDelete = async () => {
    if (!goal) return;
    try {
      await remove.mutateAsync(goal.goalId);
      setConfirmDelete(false);
      router.dismissTo("/plan/goals");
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
      <AmountField
        label={t("mobilePlan.goal.target")}
        value={target}
        onChange={setTarget}
        error={errors.target}
      />
      <DateField
        label={t("mobilePlan.goal.targetOn")}
        value={targetOn}
        today={today}
        onChange={setTargetOn}
        clearable
        error={errors.targetOn}
      />
      <SelectField
        label={t("mobilePlan.goal.linkedDebt")}
        options={(debts.data ?? []).map((d) => ({ value: d.debtId, label: d.name }))}
        value={debtId}
        onChange={setDebtId}
        clearLabel={t("mobilePlan.form.none")}
        placeholder={t("mobilePlan.form.none")}
      />
      {debtId ? (
        <Text className="font-sans text-small text-text-muted">
          {t("mobilePlan.goal.debtHint")}
        </Text>
      ) : (
        <AmountField
          label={t("mobilePlan.goal.saved")}
          value={saved}
          onChange={setSaved}
          error={errors.saved}
        />
      )}
      {preview !== null ? (
        <Text className="font-inter-medium text-small text-text">
          {t("mobilePlan.goal.previewMonthly", {
            amount: settings.money(preview, { ignoreHide: true }),
          })}
        </Text>
      ) : null}
      {failed ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {failed}
        </Text>
      ) : null}
      <Button label={t("mobile.common.save")} onPress={submit} loading={save.isPending} />
      {goal ? (
        <Button
          label={t("mobilePlan.goal.delete")}
          variant="secondary"
          onPress={() => setConfirmDelete(true)}
        />
      ) : null}
      <ConfirmSheet
        visible={confirmDelete}
        title={t("mobilePlan.goal.delete")}
        message={t("mobilePlan.goal.deleteBody")}
        confirmLabel={t("mobilePlan.goal.delete")}
        loading={remove.isPending}
        onConfirm={onDelete}
        onClose={() => setConfirmDelete(false)}
      />
    </View>
  );
}
