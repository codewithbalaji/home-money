import { useTranslation } from "react-i18next";
import { DebtForm } from "../../../../components/plan/debt-form";
import { PlanScreen } from "../../../../components/plan/plan-screen";

export default function NewLoan() {
  const { t } = useTranslation();
  return (
    <PlanScreen title={t("mobilePlan.loan.new")}>
      <DebtForm />
    </PlanScreen>
  );
}
