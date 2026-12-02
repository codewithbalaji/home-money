import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { DebtForm } from "../../../../../components/plan/debt-form";
import { PlanScreen } from "../../../../../components/plan/plan-screen";
import { useDebt } from "../../../../../lib/plan/hooks";

export default function EditLoan() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debt = useDebt(id);
  return (
    <PlanScreen title={t("mobilePlan.loan.edit")}>
      {debt.data ? (
        <DebtForm debt={debt.data} />
      ) : (
        <Text className="font-sans text-body text-text-muted">
          {debt.isPending ? t("mobilePlan.loading") : t("mobilePlan.notFound")}
        </Text>
      )}
    </PlanScreen>
  );
}
