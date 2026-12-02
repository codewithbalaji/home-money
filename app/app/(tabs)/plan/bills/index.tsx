import { daysUntil, todayIn } from "@home-money/backend/dates";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { EmptyState } from "../../../../components/empty-state";
import { UpcomingRow } from "../../../../components/plan/cards";
import { MarkPaidSheet, type PayableBill } from "../../../../components/plan/mark-paid-sheet";
import { HeaderAction, PlanScreen } from "../../../../components/plan/plan-screen";
import { groupBills } from "../../../../lib/plan/bills";
import { useBills } from "../../../../lib/plan/hooks";
import { planHref } from "../../../../lib/plan/nav";
import { useSettings } from "../../../../lib/settings";

export default function Bills() {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const today = todayIn(settings.prefs.timezone);
  const bills = useBills();
  const [paying, setPaying] = useState<PayableBill | null>(null);

  const active = (bills.data ?? []).filter((b) => b.isActive);
  const inactive = (bills.data ?? []).filter((b) => !b.isActive);
  const groups = groupBills(active, today);
  const sections = [
    { key: "overdue", items: groups.overdue },
    { key: "thisWeek", items: groups.thisWeek },
    { key: "later", items: groups.later },
  ] as const;

  return (
    <PlanScreen
      title={t("mobilePlan.sections.bills")}
      action={
        <HeaderAction
          label={t("mobilePlan.add")}
          onPress={() => router.push(planHref("bills/new"))}
        />
      }
      refreshing={bills.isRefetching}
      onRefresh={() => bills.refetch()}
    >
      {bills.data && bills.data.length === 0 ? (
        <EmptyState
          message={t("mobilePlan.bill.empty")}
          actionLabel={t("mobilePlan.bill.add")}
          onAction={() => router.push(planHref("bills/new"))}
        />
      ) : null}
      {sections.map((s) =>
        s.items.length === 0 ? null : (
          <View key={s.key}>
            <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
              {t(`mobilePlan.bill.group.${s.key}`)}
            </Text>
            {s.items.map((b) => (
              <UpcomingRow
                key={b.id}
                item={{
                  name: b.name,
                  amountMinor: b.amountMinor,
                  isAmountVariable: b.isAmountVariable,
                  daysLeft: daysUntil(b.nextDueOn, today),
                  kind: "bill",
                }}
                onPress={() => router.push(planHref(`bills/${b.id}`))}
                onMarkPaid={() =>
                  setPaying({
                    id: b.id,
                    name: b.name,
                    amountMinor: b.amountMinor,
                    isAmountVariable: b.isAmountVariable,
                    walletId: b.defaultWalletId,
                    debtId: b.debtId,
                  })
                }
              />
            ))}
          </View>
        ),
      )}
      {inactive.length > 0 ? (
        <View>
          <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
            {t("mobilePlan.bill.group.inactive")}
          </Text>
          {inactive.map((b) => (
            <UpcomingRow
              key={b.id}
              item={{
                name: b.name,
                amountMinor: b.amountMinor,
                isAmountVariable: b.isAmountVariable,
                daysLeft: null,
                kind: "bill",
              }}
              onPress={() => router.push(planHref(`bills/${b.id}`))}
            />
          ))}
        </View>
      ) : null}
      <MarkPaidSheet bill={paying} onClose={() => setPaying(null)} />
    </PlanScreen>
  );
}
