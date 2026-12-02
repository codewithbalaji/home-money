import { todayIn } from "@home-money/backend/dates";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AmountText } from "../../components/amount-text";
import { DueBadge } from "../../components/due-badge";
import { EmptyState } from "../../components/empty-state";
import { OfflineBanner } from "../../components/offline-banner";
import { SegmentedControl } from "../../components/segmented-control";
import { DeletionBanner } from "../../components/settings/deletion-banner";
import { StatBlock } from "../../components/stat-block";
import { TransactionRow } from "../../components/transaction-row";
import { UpdateBanner } from "../../components/update-banner";
import { dueSoon } from "../../lib/data/due";
import { type Scope, scopeKey, useDayTransactions, useSummary } from "../../lib/data/hooks";
import { cycleLabel, monthName } from "../../lib/data/label";
import { compare, currentCycle, shiftCycle } from "../../lib/data/period";
import { useUpcoming } from "../../lib/data/report-hooks";
import { useQueuedTransactionIds } from "../../lib/offline/queue";
import { useSettings } from "../../lib/settings";

const MINUS = "−";

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const { prefs, me } = settings;
  const [scope, setScope] = useState<Scope>("me");
  const [refreshing, setRefreshing] = useState(false);

  const today = todayIn(prefs.timezone);
  const cycle = currentCycle(today, prefs.cycle_start_day);
  const previous = shiftCycle(cycle, -1, prefs.cycle_start_day);
  const scoped = scopeKey(scope, me.memberId);
  const current = useSummary(cycle, scoped);
  const before = useSummary(previous, scoped);
  const list = useDayTransactions(today, scoped);
  const queued = useQueuedTransactionIds();
  const upcoming = useUpcoming(7);
  const due = dueSoon(upcoming.data ?? []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      current.refetch(),
      before.refetch(),
      list.refetch(),
      upcoming.refetch(),
    ]);
    setRefreshing(false);
  }, [current, before, list, upcoming]);

  const net = current.data?.netMinor;
  const change = net !== undefined && before.data ? compare(net, before.data.netMinor) : null;
  const period = monthName(t, previous);
  const failed = current.isError && !current.data;

  const header = (
    <View className="gap-6 pb-2">
      <OfflineBanner />
      <DeletionBanner />
      <UpdateBanner />
      <View className="flex-row items-center justify-between">
        <Text accessibilityRole="header" className="font-inter-semibold text-page text-text">
          {me.displayName
            ? t("mobileHome.greeting", { name: me.displayName })
            : t("mobile.home.title")}
        </Text>
        <Text className="font-inter-medium text-small text-text-muted">{cycleLabel(t, cycle)}</Text>
      </View>

      <View className="gap-1">
        <Text className="font-inter-medium text-small text-text-muted">{t("mobileHome.left")}</Text>
        <Text
          accessibilityLabel={net === undefined ? t("mobile.common.loading") : undefined}
          className="font-inter-semibold text-hero text-text"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {net === undefined
            ? "—"
            : `${net < 0n ? MINUS : ""}${settings.money(net < 0n ? -net : net, { ignoreHide: false })}`}
        </Text>
        {change ? (
          <Text className="font-sans text-small text-text-muted">
            {change.direction === "same"
              ? t("mobileHome.sameAs", { period })
              : `${change.direction === "up" ? "↑" : "↓"} ${t(
                  change.direction === "up" ? "mobileHome.moreThan" : "mobileHome.lessThan",
                  { amount: settings.money(change.diffMinor), period },
                )}`}
          </Text>
        ) : null}
        {failed ? (
          <Text accessibilityRole="alert" className="font-sans text-small text-danger">
            {t("mobileHome.loadError")}
          </Text>
        ) : null}
      </View>

      <View className="flex-row gap-3">
        <View className="flex-1 rounded-card border border-border bg-surface p-4">
          <StatBlock label={t("mobileHome.moneyIn")}>
            <AmountText minor={current.data?.incomeMinor ?? 0n} kind="income" size="stat" />
          </StatBlock>
        </View>
        <View className="flex-1 rounded-card border border-border bg-surface p-4">
          <StatBlock label={t("mobileHome.moneyOut")}>
            <AmountText minor={current.data?.expenseMinor ?? 0n} kind="expense" size="stat" />
          </StatBlock>
        </View>
      </View>

      {due.length > 0 ? (
        <View className="gap-1" testID="due-soon">
          <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
            {t("mobileReports.home.dueSoon")}
          </Text>
          {due.map((item) => (
            <Pressable
              key={`${item.kind}-${item.itemId}`}
              accessibilityRole="button"
              accessibilityLabel={item.name}
              onPress={() => router.push("/plan/bills" as never)}
              className="min-h-14 flex-row items-center gap-3 py-2 active:bg-surface-muted"
            >
              <Text numberOfLines={1} className="flex-1 font-inter-medium text-body text-text">
                {item.name}
              </Text>
              {item.amountMinor !== null ? (
                <Text
                  className="font-sans text-small text-text-muted"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {settings.money(item.amountMinor)}
                </Text>
              ) : null}
              <DueBadge kind={item.kind} daysLeft={item.daysLeft} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View className="flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
          {t("mobileHome.today")}
        </Text>
        <View className="w-44">
          <SegmentedControl
            options={[
              { value: "me", label: t("mobileHome.me") },
              { value: "all", label: t("mobileHome.family") },
            ]}
            value={scope}
            onChange={setScope}
          />
        </View>
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      <FlashList
        data={list.data ?? []}
        keyExtractor={(tx) => tx.id}
        contentContainerStyle={{ padding: 16 }}
        refreshing={refreshing}
        onRefresh={onRefresh}
        extraData={queued}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <TransactionRow
            tx={item}
            pending={queued.has(item.id)}
            onPress={() => router.push(`/transaction/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          list.isPending ? null : (
            <EmptyState
              message={t("mobile.empty.noSpendsToday")}
              actionLabel={t("mobile.empty.addOne")}
              onAction={() => router.push("/add")}
            />
          )
        }
        ListFooterComponent={
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push("/history")}
            className="min-h-12 items-start justify-center"
          >
            <Text className="font-inter-medium text-body text-primary">
              {t("mobileHome.seeAll")} ›
            </Text>
          </Pressable>
        }
      />
    </View>
  );
}
