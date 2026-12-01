import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { BillForm } from "../../../../components/plan/bill-form";
import { PlanScreen } from "../../../../components/plan/plan-screen";
import { useBills } from "../../../../lib/plan/hooks";

export default function EditBill() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const bills = useBills();
  const bill = bills.data?.find((b) => b.id === id);
  return (
    <PlanScreen title={t("mobilePlan.bill.edit")}>
      {bill ? (
        <BillForm bill={bill} />
      ) : (
        <Text className="font-sans text-body text-text-muted">
          {bills.isPending ? t("mobilePlan.loading") : t("mobilePlan.notFound")}
        </Text>
      )}
    </PlanScreen>
  );
}
