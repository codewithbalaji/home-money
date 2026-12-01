import { useTranslation } from "react-i18next";
import { GoalForm } from "../../../../components/plan/goal-form";
import { PlanScreen } from "../../../../components/plan/plan-screen";

export default function NewGoal() {
  const { t } = useTranslation();
  return (
    <PlanScreen title={t("mobilePlan.goal.new")}>
      <GoalForm />
    </PlanScreen>
  );
}
