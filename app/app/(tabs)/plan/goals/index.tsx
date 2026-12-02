import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { EmptyState } from "../../../../components/empty-state";
import { GoalCard } from "../../../../components/plan/cards";
import { HeaderAction, PlanScreen } from "../../../../components/plan/plan-screen";
import { useGoals } from "../../../../lib/plan/hooks";
import { planHref } from "../../../../lib/plan/nav";

export default function Goals() {
  const { t } = useTranslation();
  const router = useRouter();
  const goals = useGoals();
  const active = (goals.data ?? []).filter((g) => g.status === "active");
  const done = (goals.data ?? []).filter((g) => g.status !== "active");
  const open = (id: string) => () => router.push(planHref(`goals/${id}`));
  return (
    <PlanScreen
      title={t("mobilePlan.sections.goals")}
      action={
        <HeaderAction
          label={t("mobilePlan.add")}
          onPress={() => router.push(planHref("goals/new"))}
        />
      }
      refreshing={goals.isRefetching}
      onRefresh={() => goals.refetch()}
    >
      {goals.data && goals.data.length === 0 ? (
        <EmptyState
          message={t("mobilePlan.goal.empty")}
          actionLabel={t("mobilePlan.goal.add")}
          onAction={() => router.push(planHref("goals/new"))}
        />
      ) : null}
      <View className="gap-3">
        {active.map((g) => (
          <GoalCard key={g.goalId} goal={g} onPress={open(g.goalId)} />
        ))}
      </View>
      {done.length > 0 ? (
        <View className="gap-3">
          <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
            {t("mobilePlan.goal.doneSection")}
          </Text>
          {done.map((g) => (
            <GoalCard key={g.goalId} goal={g} onPress={open(g.goalId)} />
          ))}
        </View>
      ) : null}
    </PlanScreen>
  );
}
