import { daysUntil, todayIn } from "@home-money/backend/dates";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { Button } from "../../../../../components/button";
import { DueBadge } from "../../../../../components/due-badge";
import { OutstandingChart } from "../../../../../components/plan/outstanding-chart";
import { Card, HeaderAction, PlanScreen } from "../../../../../components/plan/plan-screen";
import { RecordPaymentSheet } from "../../../../../components/plan/record-payment-sheet";
import { WhatIfCard } from "../../../../../components/plan/what-if-card";
import { ProgressBar } from "../../../../../components/progress-bar";
import { useDebtPayments, useDebts, useOutstandingSeries } from "../../../../../lib/plan/hooks";
import { planHref } from "../../../../../lib/plan/nav";
import { useSettings } from "../../../../../lib/settings";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="min-h-10 flex-row items-center justify-between gap-3">
      <Text className="font-sans text-small text-text-muted">{label}</Text>
      <View className="flex-1 items-end">{children}</View>
    </View>
  );
}
const Value = ({ children }: { children: React.ReactNode }) => (
  <Text className="font-inter-medium text-body text-text">{children}</Text>
);

export default function LoanDetail() {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = todayIn(settings.prefs.timezone);
  const debts = useDebts();
  const payments = useDebtPayments(id);
  const debt = debts.data?.find((d) => d.debtId === id);
  const series = useOutstandingSeries(id, debt?.startOn, today);
  const [paying, setPaying] = useState(false);

  if (!debt) {
    return (
      <PlanScreen title={t("mobilePlan.sections.loans")}>
        <Text className="font-sans text-body text-text-muted">
          {debts.isPending ? t("mobilePlan.loading") : t("mobilePlan.notFound")}
        </Text>
      </PlanScreen>
    );
  }
  const money = (v: bigint) => settings.money(v);
  const active = debt.status === "active";

  return (
    <PlanScreen
      title={debt.name}
      action={
        <HeaderAction
          label={t("mobilePlan.edit")}
          onPress={() => router.push(planHref(`loans/${id}/edit`))}
        />
      }
      refreshing={debts.isRefetching}
      onRefresh={() => {
        debts.refetch();
        payments.refetch();
        series.refetch();
      }}
      footer={
        active ? (
          <Button label={t("mobilePlan.payment.record")} onPress={() => setPaying(true)} />
        ) : undefined
      }
    >
      <Card>
        <Text className="font-sans text-small text-text-muted">
          {t("mobilePlan.loan.outstanding")}
        </Text>
        <Text className="font-inter-semibold text-stat text-text">
          {money(debt.outstandingMinor)}
        </Text>
        <Text className="font-sans text-small text-text-muted">
          {t("mobilePlan.loan.originalOf", { amount: money(debt.principalMinor) })}
        </Text>
        <ProgressBar
          pct={debt.paidPct}
          label={t("mobilePlan.loan.paidPct", { pct: debt.paidPct })}
        />
        <Text className="font-sans text-small text-text-muted">
          {active
            ? t("mobilePlan.loan.paidPct", { pct: debt.paidPct })
            : t("mobilePlan.loan.closed")}
        </Text>
      </Card>

      <Card>
        {debt.lender ? (
          <Fact label={t("mobilePlan.loan.lender")}>
            <Value>{debt.lender}</Value>
          </Fact>
        ) : null}
        <Fact label={t("mobilePlan.loan.kind")}>
          <Value>{t(`mobilePlan.loan.kinds.${debt.kind}`)}</Value>
        </Fact>
        {debt.interestRateBps !== null ? (
          <Fact label={t("mobilePlan.loan.rate")}>
            <Value>
              {t("mobilePlan.loan.rateValue", { rate: String(debt.interestRateBps / 100) })}
            </Value>
          </Fact>
        ) : null}
        {debt.emiMinor !== null ? (
          <Fact label={t("mobilePlan.loan.emi")}>
            <Value>{money(debt.emiMinor)}</Value>
          </Fact>
        ) : null}
        {debt.tenureMonths !== null ? (
          <Fact label={t("mobilePlan.loan.tenure")}>
            <Value>{debt.tenureMonths}</Value>
          </Fact>
        ) : null}
        <Fact label={t("mobilePlan.loan.startOn")}>
          <Value>{settings.date(debt.startOn)}</Value>
        </Fact>
        {debt.dueOn ? (
          <Fact label={t("mobilePlan.loan.dueOn")}>
            <Value>{settings.date(debt.dueOn)}</Value>
            {active ? <DueBadge kind="debt_due" daysLeft={daysUntil(debt.dueOn, today)} /> : null}
          </Fact>
        ) : null}
        {debt.auctionOn ? (
          <Fact label={t("mobilePlan.loan.auctionOn")}>
            <Value>{settings.date(debt.auctionOn)}</Value>
            {active && debt.daysToAuction !== null ? (
              <DueBadge kind="auction" daysLeft={debt.daysToAuction} />
            ) : null}
          </Fact>
        ) : null}
        {debt.pledgedAssetName ? (
          <Fact label={t("mobilePlan.loan.pledged")}>
            <Value>{debt.pledgedAssetName}</Value>
          </Fact>
        ) : null}
        <Fact label={t("mobilePlan.loan.interestPaid")}>
          <Value>{money(debt.interestPaidTotalMinor)}</Value>
        </Fact>
      </Card>

      {active ? (
        <WhatIfCard
          outstandingMinor={debt.outstandingMinor}
          interestRateBps={debt.interestRateBps}
          emiMinor={debt.emiMinor}
        />
      ) : null}

      {series.data && series.data.length > 1 ? (
        <View className="gap-2">
          <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
            {t("mobilePlan.loan.overTime")}
          </Text>
          <OutstandingChart points={series.data} />
        </View>
      ) : null}

      <View>
        <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
          {t("mobilePlan.payment.history")}
        </Text>
        {payments.data && payments.data.length === 0 ? (
          <Text className="py-3 font-sans text-body text-text-muted">
            {t("mobilePlan.payment.none")}
          </Text>
        ) : null}
        {(payments.data ?? []).map((p) => (
          <View
            key={p.transactionId}
            className="min-h-14 justify-center border-b border-border py-2"
          >
            <View className="flex-row justify-between gap-2">
              <Text className="font-inter-medium text-body text-text">
                {settings.date(p.occurredOn)}
              </Text>
              <Text className="font-inter-medium text-body text-text">{money(p.amountMinor)}</Text>
            </View>
            <Text className="font-sans text-small text-text-muted">
              {t("mobilePlan.payment.split", {
                principal: money(p.principalMinor),
                interest: money(p.interestMinor),
              })}
            </Text>
          </View>
        ))}
      </View>

      <RecordPaymentSheet
        debt={{
          id: debt.debtId,
          name: debt.name,
          outstandingMinor: debt.outstandingMinor,
          interestRateBps: debt.interestRateBps,
          emiMinor: debt.emiMinor,
        }}
        visible={paying}
        onClose={() => setPaying(false)}
      />
    </PlanScreen>
  );
}
