import type {
  BudgetVsActual,
  DebtProgress,
  GoalProgress,
  UpcomingItem,
} from "@home-money/backend/api";
import { daysUntil, todayIn } from "@home-money/backend/dates";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { barPct, budgetState } from "../../lib/plan/budget";
import { useSettings } from "../../lib/settings";
import { DueBadge } from "../due-badge";
import { ProgressBar } from "../progress-bar";
import { Card } from "./plan-screen";

export function LoanCard({ debt, onPress }: { debt: DebtProgress; onPress: () => void }) {
  const { t } = useTranslation();
  const settings = useSettings();
  const today = todayIn(settings.prefs.timezone);
  const closed = debt.status === "closed";
  return (
    <Card onPress={onPress} label={debt.name}>
      <Text className="font-inter-semibold text-body text-text">{debt.name}</Text>
      <Text className="font-sans text-small text-text-muted">
        {t("mobilePlan.loan.leftOf", {
          left: settings.money(debt.outstandingMinor),
          total: settings.money(debt.principalMinor, { compact: true }),
        })}
      </Text>
      <ProgressBar pct={debt.paidPct} label={t("mobilePlan.loan.paidPct", { pct: debt.paidPct })} />
      <Text className="font-sans text-small text-text-muted">
        {closed ? t("mobilePlan.loan.closed") : t("mobilePlan.loan.paidPct", { pct: debt.paidPct })}
      </Text>
      {!closed ? (
        <View className="flex-row flex-wrap items-center gap-2">
          {debt.dueOn ? <DueBadge kind="debt_due" daysLeft={daysUntil(debt.dueOn, today)} /> : null}
          {debt.daysToAuction !== null ? (
            <DueBadge kind="auction" daysLeft={debt.daysToAuction} />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

export function BudgetRow({ row }: { row: BudgetVsActual }) {
  const { t } = useTranslation();
  const settings = useSettings();
  const state = budgetState(row.pctUsed);
  const over = row.remainingMinor < 0n ? -row.remainingMinor : 0n;
  return (
    <View className="gap-1 py-2" accessible>
      <View className="flex-row items-baseline justify-between gap-2">
        <Text numberOfLines={1} className="flex-1 font-inter-medium text-body text-text">
          {row.categoryName}
        </Text>
        <Text className="font-sans text-small text-text-muted">
          {t("mobilePlan.budget.usedOf", {
            used: settings.money(row.actualMinor),
            limit: settings.money(row.limitMinor),
          })}
        </Text>
      </View>
      <ProgressBar
        pct={barPct(row.pctUsed)}
        tone={state === "ok" ? "primary" : state}
        label={row.categoryName}
      />
      <Text
        className={`font-inter-medium text-caption ${
          state === "danger"
            ? "text-danger"
            : state === "warning"
              ? "text-warning"
              : "text-text-muted"
        }`}
      >
        {state === "danger"
          ? t("mobilePlan.budget.over", {
              amount: settings.money(over),
              pct: Math.round(row.pctUsed),
            })
          : state === "warning"
            ? t("mobilePlan.budget.near", { pct: Math.round(row.pctUsed) })
            : t("mobilePlan.budget.pctUsed", { pct: Math.round(row.pctUsed) })}
      </Text>
    </View>
  );
}

export function GoalCard({ goal, onPress }: { goal: GoalProgress; onPress: () => void }) {
  const { t } = useTranslation();
  const settings = useSettings();
  return (
    <Card onPress={onPress} label={goal.name}>
      <Text className="font-inter-semibold text-body text-text">{goal.name}</Text>
      <Text className="font-sans text-small text-text-muted">
        {t("mobilePlan.goal.savedOf", {
          saved: settings.money(goal.savedMinor),
          target: settings.money(goal.targetMinor, { compact: true }),
        })}
      </Text>
      <ProgressBar pct={goal.pct} label={t("mobilePlan.goal.pct", { pct: Math.round(goal.pct) })} />
      <Text className="font-sans text-small text-text-muted">
        {goal.isReached
          ? t("mobilePlan.goal.reached")
          : goal.monthlyNeededMinor !== null && goal.targetOn
            ? t("mobilePlan.goal.monthlyNeeded", {
                amount: settings.money(goal.monthlyNeededMinor),
                date: settings.date(goal.targetOn),
              })
            : t("mobilePlan.goal.pct", { pct: Math.round(goal.pct) })}
      </Text>
    </Card>
  );
}

/** One due-soon line: name + amount, DueBadge, and (bills) a Mark paid action. */
export function UpcomingRow({
  item,
  onPress,
  onMarkPaid,
}: {
  item: Pick<UpcomingItem, "name" | "amountMinor" | "isAmountVariable" | "kind"> & {
    /** null = no badge (inactive bill). */
    daysLeft: number | null;
  };
  onPress?: () => void;
  onMarkPaid?: () => void;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const amount =
    item.amountMinor === null
      ? ""
      : item.isAmountVariable
        ? t("mobilePlan.bill.about", { amount: settings.money(item.amountMinor) })
        : settings.money(item.amountMinor);
  return (
    <View className="min-h-14 flex-row items-center gap-2 border-b border-border py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.name}
        onPress={onPress}
        disabled={!onPress}
        className="min-h-12 flex-1 justify-center gap-1"
      >
        <View className="flex-row items-baseline justify-between gap-2">
          <Text numberOfLines={1} className="flex-1 font-inter-medium text-body text-text">
            {item.name}
          </Text>
          <Text className="font-sans text-body text-text">{amount}</Text>
        </View>
        {item.daysLeft !== null ? <DueBadge kind={item.kind} daysLeft={item.daysLeft} /> : null}
      </Pressable>
      {onMarkPaid ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("mobilePlan.markPaid.action")} ${item.name}`}
          onPress={onMarkPaid}
          className="min-h-12 justify-center rounded-control border border-border px-3 active:bg-surface-muted"
        >
          <Text className="font-inter-semibold text-small text-primary">
            {t("mobilePlan.markPaid.action")}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
