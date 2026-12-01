import { useTranslation } from "react-i18next";
import { BillForm } from "../../../../components/plan/bill-form";
import { PlanScreen } from "../../../../components/plan/plan-screen";

export default function NewBill() {
  const { t } = useTranslation();
  return (
    <PlanScreen title={t("mobilePlan.bill.new")}>
      <BillForm />
    </PlanScreen>
  );
}
