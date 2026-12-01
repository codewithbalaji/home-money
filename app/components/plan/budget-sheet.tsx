import { fromMinor } from "@home-money/backend/money";
import { makeBudgetSchema } from "@home-money/backend/schemas";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { fieldErrors, planErrorKey } from "../../lib/plan/forms";
import { usePlanRef, useRemoveBudget, useSetBudget } from "../../lib/plan/hooks";
import { useSettings } from "../../lib/settings";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { AmountField, SelectField } from "./fields";

export interface BudgetTarget {
  categoryId: string | null;
  limitMinor: bigint | null;
  /** Existing budget row id (enables Remove). */
  recordId: string | null;
}

/** Set / change / remove one category's limit for the current budget month. */
export function BudgetSheet({
  target,
  month,
  takenCategoryIds,
  onClose,
}: {
  target: BudgetTarget | null;
  month: string;
  takenCategoryIds: string[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet visible={!!target} onClose={onClose} title={t("mobilePlan.budget.sheetTitle")}>
      {target ? (
        <Body
          key={`${target.categoryId}-${target.recordId}`}
          target={target}
          month={month}
          taken={takenCategoryIds}
          onClose={onClose}
        />
      ) : null}
    </Sheet>
  );
}

function Body({
  target,
  month,
  taken,
  onClose,
}: {
  target: BudgetTarget;
  month: string;
  taken: string[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const currency = settings.prefs.currency;
  const ref = usePlanRef();
  const set = useSetBudget();
  const remove = useRemoveBudget();
  const [categoryId, setCategoryId] = useState<string | null>(target.categoryId);
  const [limit, setLimit] = useState(
    target.limitMinor ? fromMinor(target.limitMinor, currency) : "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);

  const submit = async () => {
    const parsed = makeBudgetSchema(currency).safeParse({ categoryId, month, limit });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues, t));
      return;
    }
    try {
      await set.mutateAsync({
        categoryId: parsed.data.categoryId,
        month: parsed.data.month,
        limitMinor: parsed.data.limit,
      });
      onClose();
    } catch (e) {
      setFailed(t(planErrorKey(e)));
    }
  };
  const onRemove = async () => {
    if (!target.recordId) return;
    try {
      await remove.mutateAsync(target.recordId);
      onClose();
    } catch (e) {
      setFailed(t(planErrorKey(e)));
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 pb-2">
      <SelectField
        label={t("mobilePlan.form.category")}
        options={ref.data.expenseCategories
          .filter((c) => c.id === target.categoryId || !taken.includes(c.id))
          .map((c) => ({ value: c.id, label: c.name }))}
        value={categoryId}
        onChange={target.categoryId ? () => {} : setCategoryId}
        placeholder={t("mobilePlan.form.choose")}
        error={errors.categoryId}
      />
      <AmountField
        label={t("mobilePlan.budget.limit")}
        value={limit}
        onChange={setLimit}
        error={errors.limit}
      />
      {failed ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {failed}
        </Text>
      ) : null}
      <View className="gap-2">
        <Button label={t("mobile.common.save")} onPress={submit} loading={set.isPending} />
        {target.recordId ? (
          <Button
            label={t("mobilePlan.budget.remove")}
            variant="secondary"
            onPress={onRemove}
            loading={remove.isPending}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}
