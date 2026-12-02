import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { GoalForm } from "../../../../../components/plan/goal-form";
import { PlanScreen } from "../../../../../components/plan/plan-screen";
import { useGoals } from "../../../../../lib/plan/hooks";

export default function EditGoal() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goals = useGoals();
  const goal = goals.data?.find((g) => g.goalId === id);
  return (
    <PlanScreen title={t("mobilePlan.goal.edit")}>
      {goal ? (
        <GoalForm goal={goal} />
      ) : (
        <Text className="font-sans text-body text-text-muted">
          {goals.isPending ? t("mobilePlan.loading") : t("mobilePlan.notFound")}
        </Text>
      )}
    </PlanScreen>
  );
}
