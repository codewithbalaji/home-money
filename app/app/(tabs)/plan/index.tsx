import { todayIn } from "@home-money/backend/dates";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState } from "../../../components/empty-state";
import { BudgetRow, GoalCard, LoanCard, UpcomingRow } from "../../../components/plan/cards";
import { MarkPaidSheet, type PayableBill } from "../../../components/plan/mark-paid-sheet";
import { Section } from "../../../components/plan/plan-screen";
import { useBudgets, useDebts, useGoals, useUpcoming } from "../../../lib/plan/hooks";
import { planHref } from "../../../lib/plan/nav";
import { useSettings } from "../../../lib/settings";

const SHOWN = 3;

export default function Plan() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const today = todayIn(settings.prefs.timezone);
  const debts = useDebts();
  const upcoming = useUpcoming(30);
  const budgets = useBudgets(today);
  const goals = useGoals();
  const [paying, setPaying] = useState<PayableBill | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([
      debts.refetch(),
      upcoming.refetch(),
      budgets.refetch(),
      goals.refetch(),
    ]);
    setRefreshing(false);
  };

  const activeDebts = (debts.data ?? []).filter((d) => d.status === "active");
  const dueSoon = (upcoming.data ?? []).filter((u) => u.kind !== "auction");
  const topBudgets = (budgets.data ?? []).slice(0, SHOWN);
  const activeGoals = (goals.data ?? []).filter((g) => g.status === "active");
  const go = (p: string) => () => router.push(planHref(p));

  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      <ScrollView
        contentContainerClassName="gap-4 p-4 pb-12"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <Text accessibilityRole="header" className="font-inter-semibold text-page text-text">
          {t("mobile.plan.title")}
        </Text>

        <Section title={t("mobilePlan.sections.loans")} onSeeAll={go("loans")}>
          {activeDebts.length === 0 ? (
            <EmptyState
              message={t("mobilePlan.loan.empty")}
              actionLabel={t("mobilePlan.loan.add")}
              onAction={go("loans/new")}
            />
          ) : (
            <View className="gap-3">
              {activeDebts.slice(0, SHOWN).map((d) => (
                <LoanCard key={d.debtId} debt={d} onPress={go(`loans/${d.debtId}`)} />
              ))}
            </View>
          )}
        </Section>

        <Section title={t("mobilePlan.sections.bills")} onSeeAll={go("bills")}>
          {dueSoon.length === 0 ? (
            <EmptyState
              message={t("mobilePlan.bill.emptySoon")}
              actionLabel={t("mobilePlan.bill.add")}
              onAction={go("bills/new")}
            />
          ) : (
            <View>
              {dueSoon.slice(0, 5).map((u) => (
                <UpcomingRow
                  key={`${u.kind}-${u.itemId}`}
                  item={u}
                  {...(u.kind === "bill"
                    ? {
                        onMarkPaid: () =>
                          setPaying({
                            id: u.itemId,
                            name: u.name,
                            amountMinor: u.amountMinor,
                            isAmountVariable: u.isAmountVariable,
                            walletId: u.walletId,
                            debtId: u.debtId,
                          }),
                      }
                    : { onPress: go(`loans/${u.itemId}`) })}
                />
              ))}
            </View>
          )}
        </Section>

        <Section title={t("mobilePlan.sections.budgets")} onSeeAll={go("budgets")}>
          {topBudgets.length === 0 ? (
            <EmptyState
              message={t("mobilePlan.budget.empty")}
              actionLabel={t("mobilePlan.budget.set")}
              onAction={go("budgets")}
            />
          ) : (
            <View>
              {topBudgets.map((b) => (
                <BudgetRow key={b.categoryId} row={b} />
              ))}
            </View>
          )}
        </Section>

        <Section title={t("mobilePlan.sections.goals")} onSeeAll={go("goals")}>
          {activeGoals.length === 0 ? (
            <EmptyState
              message={t("mobilePlan.goal.empty")}
              actionLabel={t("mobilePlan.goal.add")}
              onAction={go("goals/new")}
            />
          ) : (
            <View className="gap-3">
              {activeGoals.slice(0, SHOWN).map((g) => (
                <GoalCard key={g.goalId} goal={g} onPress={go(`goals/${g.goalId}`)} />
              ))}
            </View>
          )}
        </Section>
      </ScrollView>
      <MarkPaidSheet bill={paying} onClose={() => setPaying(null)} />
    </View>
  );
}
