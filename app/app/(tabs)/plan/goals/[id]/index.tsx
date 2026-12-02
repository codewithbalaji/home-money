import { todayIn } from "@home-money/backend/dates";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { Button } from "../../../../../components/button";
import { AmountField } from "../../../../../components/plan/fields";
import { Card, HeaderAction, PlanScreen } from "../../../../../components/plan/plan-screen";
import { ProgressBar } from "../../../../../components/progress-bar";
import { Sheet } from "../../../../../components/sheet";
import { useToast } from "../../../../../components/toast";
import { monthlyNeeded } from "../../../../../lib/plan/goal";
import { useDebts, useGoals, useSaveGoal } from "../../../../../lib/plan/hooks";
import { planHref } from "../../../../../lib/plan/nav";
import { parseAmount } from "../../../../../lib/plan/split";
import { useSettings } from "../../../../../lib/settings";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-10 flex-row items-center justify-between gap-3">
      <Text className="font-sans text-small text-text-muted">{label}</Text>
      <Text className="flex-1 text-right font-inter-medium text-body text-text">{value}</Text>
    </View>
  );
}

export default function GoalDetail() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const settings = useSettings();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);
  const { id } = useLocalSearchParams<{ id: string }>();
  const goals = useGoals();
  const debts = useDebts();
  const save = useSaveGoal();
  const goal = goals.data?.find((g) => g.goalId === id);
  const [adding, setAdding] = useState(false);
  const [addText, setAddText] = useState("");

  if (!goal) {
    return (
      <PlanScreen title={t("mobilePlan.sections.goals")}>
        <Text className="font-sans text-body text-text-muted">
          {goals.isPending ? t("mobilePlan.loading") : t("mobilePlan.notFound")}
        </Text>
      </PlanScreen>
    );
  }
  const money = (v: bigint) => settings.money(v);
  const debtName = debts.data?.find((d) => d.debtId === goal.debtId)?.name;
  const needed =
    goal.monthlyNeededMinor ?? monthlyNeeded(goal.remainingMinor, goal.targetOn, today);
  const active = goal.status === "active";
  const addMinor = parseAmount(addText, currency);

  const setStatus = async (status: "achieved" | "archived" | "active") => {
    try {
      await save.mutateAsync({ id: goal.goalId, input: { status } });
      toast.show({ message: t(`mobilePlan.goal.status.${status}`, { name: goal.name }) });
    } catch {
      toast.show({ message: t("mobilePlan.errors.save") });
    }
  };
  const addSaved = async () => {
    if (addMinor === null || addMinor <= 0n) return;
    try {
      await save.mutateAsync({
        id: goal.goalId,
        input: { savedMinor: goal.savedMinor + addMinor },
      });
      setAdding(false);
      setAddText("");
    } catch {
      toast.show({ message: t("mobilePlan.errors.save") });
    }
  };

  return (
    <PlanScreen
      title={goal.name}
      action={
        <HeaderAction
          label={t("mobilePlan.edit")}
          onPress={() => router.push(planHref(`goals/${goal.goalId}/edit`))}
        />
      }
      refreshing={goals.isRefetching}
      onRefresh={() => goals.refetch()}
    >
      <Card>
        <Text className="font-sans text-small text-text-muted">
          {t("mobilePlan.goal.savedLabel")}
        </Text>
        <Text className="font-inter-semibold text-stat text-text">{money(goal.savedMinor)}</Text>
        <Text className="font-sans text-small text-text-muted">
          {t("mobilePlan.goal.ofTarget", { amount: money(goal.targetMinor) })}
        </Text>
        <ProgressBar
          pct={goal.pct}
          label={t("mobilePlan.goal.pct", { pct: Math.round(goal.pct) })}
        />
        <Text className="font-sans text-small text-text-muted">
          {goal.isReached
            ? t("mobilePlan.goal.reached")
            : t("mobilePlan.goal.pct", { pct: Math.round(goal.pct) })}
        </Text>
      </Card>
      <Card>
        <Fact label={t("mobilePlan.goal.remaining")} value={money(goal.remainingMinor)} />
        {goal.targetOn ? (
          <Fact label={t("mobilePlan.goal.targetOn")} value={settings.date(goal.targetOn)} />
        ) : null}
        {needed !== null && !goal.isReached ? (
          <Fact label={t("mobilePlan.goal.monthlyLabel")} value={money(needed)} />
        ) : null}
        {debtName ? <Fact label={t("mobilePlan.goal.linkedDebt")} value={debtName} /> : null}
      </Card>
      {active ? (
        <View className="gap-3">
          {!goal.debtId ? (
            <Button label={t("mobilePlan.goal.addSaved")} onPress={() => setAdding(true)} />
          ) : null}
          <Button
            label={t("mobilePlan.goal.markAchieved")}
            variant="secondary"
            onPress={() => setStatus("achieved")}
            loading={save.isPending}
          />
          <Button
            label={t("mobilePlan.goal.archive")}
            variant="ghost"
            onPress={() => setStatus("archived")}
          />
        </View>
      ) : (
        <Button
          label={t("mobilePlan.goal.reopen")}
          variant="secondary"
          onPress={() => setStatus("active")}
        />
      )}
      <Sheet
        visible={adding}
        onClose={() => setAdding(false)}
        title={t("mobilePlan.goal.addSaved")}
      >
        <View className="gap-3">
          <AmountField label={t("mobilePlan.form.amount")} value={addText} onChange={setAddText} />
          {addMinor !== null && addMinor > 0n ? (
            <Text className="font-sans text-small text-text-muted">
              {t("mobilePlan.goal.newTotal", {
                amount: settings.money(goal.savedMinor + addMinor, { ignoreHide: true }),
              })}
            </Text>
          ) : null}
          <Button
            label={t("mobile.common.save")}
            onPress={addSaved}
            disabled={addMinor === null || addMinor <= 0n}
            loading={save.isPending}
          />
        </View>
      </Sheet>
    </PlanScreen>
  );
}
