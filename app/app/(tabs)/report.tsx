import { todayIn } from "@home-money/backend/dates";
import { categoryColors } from "@home-money/backend/design";
import { useRouter } from "expo-router";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { AmountText } from "../../components/amount-text";
import { CategoryIcon } from "../../components/category-icon";
import { EmptyState } from "../../components/empty-state";
import { MemberChips } from "../../components/report/member-chips";
import { NetWorthSection } from "../../components/report/net-worth";
import { TrendChart } from "../../components/report/trend-chart";
import { Screen } from "../../components/screen";
import { SegmentedControl } from "../../components/segmented-control";
import { StatBlock } from "../../components/stat-block";
import { quantityText } from "../../lib/data/assets";
import { useBreakdown } from "../../lib/data/hooks";
import { cycleLabel, monthName } from "../../lib/data/label";
import { currentCycle, shiftCycle } from "../../lib/data/period";
import { buildReport } from "../../lib/data/report";
import {
  useAssets,
  useCashflow,
  useIncomeBySource,
  useNetWorth,
} from "../../lib/data/report-hooks";
import {
  buildIncomeSources,
  buildNetWorth,
  buildTrend,
  monthsRange,
  trendRange,
} from "../../lib/data/trend";
import { useSettings } from "../../lib/settings";
import { useMembers } from "../../lib/settings-screens/hooks";
import { useTheme } from "../../lib/theme-provider";

type Tab = "expense" | "income" | "trend";

export default function Report() {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const { colors } = useTheme();
  const prefs = settings.prefs;
  const { timezone, cycle_start_day: startDay } = prefs;
  const [tab, setTab] = useState<Tab>("expense");
  const [member, setMember] = useState("all");
  const [offset, setOffset] = useState(0);
  const kind = tab === "income" ? "income" : "expense";

  const today = todayIn(timezone);
  const thisCycle = currentCycle(today, startDay);
  const range = shiftCycle(thisCycle, offset, startDay);
  const previous = shiftCycle(range, -1, startDay);
  const current = useBreakdown(range, member);
  const before = useBreakdown(previous, member);
  const members = useMembers().data ?? [];
  const cashflow = useCashflow(trendRange(today, startDay), member);
  const bars = useMemo(
    () => (cashflow.data ? buildTrend(cashflow.data, startDay) : []),
    [cashflow.data, startDay],
  );
  const incomeSources = useIncomeBySource(monthsRange(today), member);
  const sources = useMemo(() => buildIncomeSources(incomeSources.data ?? []), [incomeSources.data]);
  const netWorth = useNetWorth(monthsRange(today));
  const netView = useMemo(
    () => (netWorth.data ? buildNetWorth(netWorth.data) : null),
    [netWorth.data],
  );
  const assets = useAssets().data ?? [];
  const goldGrams = assets
    .filter((a) => a.kind === "gold" && a.goldGrams)
    .reduce((sum, a) => sum + Number(a.goldGrams), 0);
  const goldQuantity =
    goldGrams > 0
      ? `${quantityText(goldGrams.toFixed(3), prefs.gold_unit)} ${t(`mobileSettings.goldUnit.${prefs.gold_unit}`)}`
      : null;
  const report = useMemo(
    () => (current.data ? buildReport(current.data, before.data ?? [], kind) : null),
    [current.data, before.data, kind],
  );

  const arrow = (
    icon: typeof ChevronLeft,
    label: string,
    disabled: boolean,
    onPress: () => void,
  ) => {
    const Icon = icon;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        className={`h-12 w-12 items-center justify-center ${disabled ? "opacity-40" : ""}`}
      >
        <Icon size={24} strokeWidth={1.75} color={colors.text} />
      </Pressable>
    );
  };

  const change = report?.change;
  return (
    <Screen
      title={t("mobile.report.title")}
      action={
        tab === "trend" ? undefined : (
          <View className="flex-row items-center">
            {arrow(ChevronLeft, t("mobileReport.previousPeriod"), false, () =>
              setOffset((o) => o - 1),
            )}
            <Text
              accessibilityLiveRegion="polite"
              className="font-inter-medium text-small text-text"
            >
              {cycleLabel(t, range)}
            </Text>
            {arrow(ChevronRight, t("mobileReport.nextPeriod"), offset >= 0, () =>
              setOffset((o) => o + 1),
            )}
          </View>
        )
      }
    >
      <SegmentedControl
        options={[
          { value: "expense", label: t("mobileReport.expenses") },
          { value: "income", label: t("mobileReport.income") },
          { value: "trend", label: t("mobileReports.tabs.trend") },
        ]}
        value={tab}
        onChange={setTab}
      />
      {members.length > 1 ? (
        <MemberChips
          members={members
            .filter((m) => m.isActive)
            .map((m) => ({ id: m.id, name: m.displayName }))}
          value={member}
          onChange={setMember}
        />
      ) : null}

      {tab === "trend" ? (
        <>
          {cashflow.data ? (
            <TrendChart bars={bars} />
          ) : cashflow.isError ? (
            <Text accessibilityRole="alert" className="font-sans text-body text-danger">
              {t("mobileReport.loadError")}
            </Text>
          ) : null}
          {netView ? <NetWorthSection view={netView} goldQuantity={goldQuantity} /> : null}
        </>
      ) : report ? (
        <>
          <StatBlock
            label={t("mobileReport.total")}
            delta={
              change && change.percent !== null
                ? {
                    direction: change.direction,
                    percent: change.percent,
                    period: monthName(t, previous),
                  }
                : undefined
            }
          >
            <AmountText minor={report.totalMinor} kind={kind} size="stat" signed={false} />
          </StatBlock>

          {report.rows.length === 0 ? (
            <EmptyState message={t("mobileReport.empty")} />
          ) : (
            <View>
              {report.rows.map((row) => {
                const amount = settings.money(row.amountMinor);
                return (
                  <Pressable
                    key={row.categoryId}
                    accessibilityRole="button"
                    accessibilityLabel={`${t("mobileReport.row", {
                      name: row.name,
                      amount,
                      percent: row.percent,
                    })}${
                      row.change?.percent != null
                        ? `, ${t("mobileReport.rowChange", { direction: row.change.direction, percent: row.change.percent })}`
                        : ""
                    }`}
                    onPress={() =>
                      router.push({ pathname: "/history", params: { categoryId: row.categoryId } })
                    }
                    className="min-h-14 gap-1 py-2 active:bg-surface-muted"
                  >
                    <View className="flex-row items-center gap-3">
                      <CategoryIcon category={row} />
                      <Text
                        numberOfLines={1}
                        className="flex-1 font-inter-medium text-body text-text"
                      >
                        {row.name}
                      </Text>
                      <Text className="font-sans text-small text-text-muted">{row.percent}%</Text>
                      <Text
                        className="font-inter-semibold text-body text-text"
                        style={{ fontVariant: ["tabular-nums"] }}
                      >
                        {amount}
                      </Text>
                    </View>
                    <View className="ml-11 h-2 rounded-full bg-surface-muted">
                      <View
                        testID={`bar-${row.categoryId}`}
                        className="h-2 rounded-full"
                        style={{
                          width: `${Math.max(row.barRatio * 100, 2)}%`,
                          backgroundColor: categoryColors[row.color],
                        }}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
          {tab === "income" && sources.length > 0 ? (
            <View testID="income-sources" className="gap-2">
              <Text
                accessibilityRole="header"
                className="font-inter-semibold text-section text-text"
              >
                {t("mobileReports.income.bySource")}
              </Text>
              {sources.map((src) => (
                <View
                  key={src.categoryId}
                  accessible
                  accessibilityLabel={t("mobileReports.income.row", {
                    name: src.name,
                    avg: settings.money(src.avgMinor),
                    min: settings.money(src.minMinor),
                    max: settings.money(src.maxMinor),
                  })}
                  className="gap-1 rounded-card border border-border bg-surface p-4"
                >
                  <Text className="font-inter-medium text-body text-text">{src.name}</Text>
                  <View className="flex-row gap-3">
                    {(["avg", "min", "max"] as const).map((k) => (
                      <View key={k} className="flex-1">
                        <Text className="font-sans text-small text-text-muted">
                          {t(`mobileReports.income.${k}`)}
                        </Text>
                        <Text
                          className="font-inter-medium text-small text-text"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {settings.money(src[`${k}Minor`], { compact: true })}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : current.isError ? (
        <Text accessibilityRole="alert" className="font-sans text-body text-danger">
          {t("mobileReport.loadError")}
        </Text>
      ) : null}
    </Screen>
  );
}
