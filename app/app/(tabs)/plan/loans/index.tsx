import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { EmptyState } from "../../../../components/empty-state";
import { LoanCard } from "../../../../components/plan/cards";
import { HeaderAction, PlanScreen } from "../../../../components/plan/plan-screen";
import { useDebts } from "../../../../lib/plan/hooks";
import { planHref } from "../../../../lib/plan/nav";

export default function Loans() {
  const { t } = useTranslation();
  const router = useRouter();
  const debts = useDebts();
  const active = (debts.data ?? []).filter((d) => d.status === "active");
  const closed = (debts.data ?? []).filter((d) => d.status === "closed");
  const open = (id: string) => () => router.push(planHref(`loans/${id}`));
  return (
    <PlanScreen
      title={t("mobilePlan.sections.loans")}
      action={
        <HeaderAction
          label={t("mobilePlan.add")}
          onPress={() => router.push(planHref("loans/new"))}
        />
      }
      refreshing={debts.isRefetching}
      onRefresh={() => debts.refetch()}
    >
      {debts.data && debts.data.length === 0 ? (
        <EmptyState
          message={t("mobilePlan.loan.empty")}
          actionLabel={t("mobilePlan.loan.add")}
          onAction={() => router.push(planHref("loans/new"))}
        />
      ) : null}
      <View className="gap-3">
        {active.map((d) => (
          <LoanCard key={d.debtId} debt={d} onPress={open(d.debtId)} />
        ))}
      </View>
      {closed.length > 0 ? (
        <View className="gap-3">
          <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
            {t("mobilePlan.loan.closedSection")}
          </Text>
          {closed.map((d) => (
            <LoanCard key={d.debtId} debt={d} onPress={open(d.debtId)} />
          ))}
        </View>
      ) : null}
    </PlanScreen>
  );
}
