import { todayIn } from "@home-money/backend/dates";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { EmptyState } from "../../../components/empty-state";
import { BudgetSheet, type BudgetTarget } from "../../../components/plan/budget-sheet";
import { BudgetRow } from "../../../components/plan/cards";
import { HeaderAction, PlanScreen } from "../../../components/plan/plan-screen";
import { useBudgets } from "../../../lib/plan/hooks";
import { useSettings } from "../../../lib/settings";

export default function Budgets() {
  const { t } = useTranslation();
  const settings = useSettings();
  const today = todayIn(settings.prefs.timezone);
  const budgets = useBudgets(today);
  const [target, setTarget] = useState<BudgetTarget | null>(null);
  const rows = budgets.data ?? [];
  const records = budgets.records ?? [];
  const add = () => setTarget({ categoryId: null, limitMinor: null, recordId: null });

  return (
    <PlanScreen
      title={t("mobilePlan.sections.budgets")}
      action={<HeaderAction label={t("mobilePlan.add")} onPress={add} />}
      refreshing={budgets.isRefetching}
      onRefresh={() => budgets.refetch()}
    >
      <Text className="font-sans text-small text-text-muted">
        {t("mobilePlan.budget.cycle", {
          from: settings.date(budgets.cycle.start),
          to: settings.date(budgets.cycle.end),
        })}
      </Text>
      {budgets.data && rows.length === 0 ? (
        <EmptyState
          message={t("mobilePlan.budget.empty")}
          actionLabel={t("mobilePlan.budget.set")}
          onAction={add}
        />
      ) : null}
      <View>
        {rows.map((r) => (
          <Pressable
            key={r.categoryId}
            accessibilityRole="button"
            accessibilityLabel={t("mobilePlan.budget.edit", { name: r.categoryName })}
            onPress={() =>
              setTarget({
                categoryId: r.categoryId,
                limitMinor: r.limitMinor,
                recordId: records.find((x) => x.categoryId === r.categoryId)?.id ?? null,
              })
            }
            className="min-h-14 justify-center border-b border-border active:bg-surface-muted"
          >
            <BudgetRow row={r} />
          </Pressable>
        ))}
      </View>
      <BudgetSheet
        target={target}
        month={budgets.month}
        takenCategoryIds={rows.map((r) => r.categoryId)}
        onClose={() => setTarget(null)}
      />
    </PlanScreen>
  );
}
