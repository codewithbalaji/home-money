import { addDays, todayIn } from "@home-money/backend/dates";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronDown, ChevronLeft } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState } from "../components/empty-state";
import { OfflineBanner } from "../components/offline-banner";
import { SegmentedControl } from "../components/segmented-control";
import { Sheet } from "../components/sheet";
import { SwipeRow } from "../components/swipe-row";
import { TextField } from "../components/text-field";
import { useToast } from "../components/toast";
import { TransactionRow } from "../components/transaction-row";
import { groupByDay, headerIndices } from "../lib/data/history";
import { type Scope, scopeKey, useHistory } from "../lib/data/hooks";
import { isNetworkError } from "../lib/data/mappers";
import { isOffline, useQueuedTransactionIds } from "../lib/offline/queue";
import { useQuickAdd } from "../lib/quick-add/use-quick-add";
import { useSettings } from "../lib/settings";
import { useTheme } from "../lib/theme-provider";
import type { TransactionItem } from "../lib/types";

export default function History() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const toast = useToast();
  const settings = useSettings();
  const params = useLocalSearchParams<{ categoryId?: string }>();
  const [scope, setScope] = useState<Scope>("all");
  const [categoryId, setCategoryId] = useState<string>(params.categoryId ?? "all");
  const [sheet, setSheet] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { data: ref, remove, restore } = useQuickAdd();

  const queued = useQueuedTransactionIds();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const query = useHistory(scopeKey(scope, settings.me.memberId), categoryId, q);
  const entries = useMemo(
    () => groupByDay(query.data?.pages.flatMap((p) => p.items) ?? []),
    [query.data],
  );
  const sticky = useMemo(() => headerIndices(entries), [entries]);

  const today = todayIn(settings.prefs.timezone);
  const dayLabel = (day: string) =>
    day === today
      ? t("mobileHistory.today")
      : day === addDays(today, -1)
        ? t("mobileHistory.yesterday")
        : settings.date(day);

  const onDelete = async (tx: TransactionItem) => {
    try {
      const removing = remove({ id: tx.id, item: tx });
      if (isOffline())
        removing.catch(() => {}); // queued: the row is already gone from the list
      else await removing;
      toast.show({
        message: t("mobileHistory.deleted", {
          amount: settings.money(tx.amountMinor, { ignoreHide: true }),
          category: tx.category?.name ?? t("mobile.kind.transfer"),
        }),
        actionLabel: t("mobile.common.undo"),
        onAction: () => void restore(tx.id).catch(() => {}),
      });
    } catch (e) {
      toast.show({
        message: isNetworkError(e) ? t("mobileForm.noInternet") : t("mobileHistory.deleteFailed"),
      });
    }
  };

  const selected = ref?.categories.find((c) => c.id === categoryId);
  const empty = query.isPending ? null : (
    <EmptyState
      message={
        query.isError
          ? t("mobileHistory.loadError")
          : categoryId !== "all" || scope === "me" || q
            ? t("mobileHistory.emptyFiltered")
            : t("mobileHistory.empty")
      }
      actionLabel={query.isError ? t("mobileHistory.retry") : undefined}
      onAction={query.isError ? () => void query.refetch() : undefined}
    />
  );

  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      <View className="gap-3 px-4 pb-2">
        <View className="flex-row items-center gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("mobile.common.back")}
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            className="-ml-3 h-12 w-12 items-center justify-center"
          >
            <ChevronLeft size={24} strokeWidth={1.75} color={colors.text} />
          </Pressable>
          <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
            {t("mobile.history.title")}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="w-40">
            <SegmentedControl
              options={[
                { value: "all", label: t("mobileHistory.everyone") },
                { value: "me", label: t("mobileHistory.me") },
              ]}
              value={scope}
              onChange={setScope}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("mobileHistory.category")}
            onPress={() => setSheet(true)}
            className={`min-h-12 flex-row items-center gap-1 rounded-control border px-3 ${
              selected ? "border-primary bg-primary-soft" : "border-border bg-surface"
            }`}
          >
            <Text numberOfLines={1} className="font-inter-medium text-small text-text">
              {selected?.name ?? t("mobileHistory.category")}
            </Text>
            <ChevronDown size={16} strokeWidth={1.75} color={colors["text-muted"]} />
          </Pressable>
        </View>
        <TextField
          label={t("mobileP4.history.search")}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          autoCorrect={false}
          testID="history-search"
        />
      </View>

      <FlashList
        data={entries}
        keyExtractor={(e) => (e.type === "header" ? `h-${e.day}` : e.tx.id)}
        getItemType={(e) => e.type}
        stickyHeaderIndices={sticky}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        refreshing={refreshing}
        onRefresh={async () => {
          setRefreshing(true);
          await query.refetch();
          setRefreshing(false);
        }}
        extraData={queued}
        ListHeaderComponent={<OfflineBanner />}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 16 }}
        renderItem={({ item }) =>
          item.type === "header" ? (
            <View className="flex-row items-center justify-between bg-bg py-2">
              <Text
                accessibilityRole="header"
                className="font-inter-semibold text-small text-text-muted"
              >
                {dayLabel(item.day)}
              </Text>
              {item.expenseMinor > 0n ? (
                <Text
                  className="font-inter-medium text-small text-text-muted"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {t("mobileHistory.dayTotal", { amount: settings.money(item.expenseMinor) })}
                </Text>
              ) : null}
            </View>
          ) : (
            <View className="bg-bg">
              <SwipeRow label={t("mobileHistory.delete")} onAction={() => void onDelete(item.tx)}>
                <View className="bg-bg">
                  <TransactionRow
                    tx={item.tx}
                    pending={queued.has(item.tx.id)}
                    onPress={() => router.push(`/transaction/${item.tx.id}`)}
                  />
                </View>
              </SwipeRow>
            </View>
          )
        }
      />

      <Sheet visible={sheet} onClose={() => setSheet(false)} title={t("mobileHistory.category")}>
        <ScrollView>
          {[{ id: "all", name: t("mobileHistory.allCategories") }, ...(ref?.categories ?? [])].map(
            (c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityState={{ selected: c.id === categoryId }}
                onPress={() => {
                  setCategoryId(c.id);
                  setSheet(false);
                }}
                className={`min-h-12 justify-center rounded-control px-3 ${
                  c.id === categoryId ? "bg-primary-soft" : ""
                }`}
              >
                <Text className="font-inter-medium text-body text-text">{c.name}</Text>
              </Pressable>
            ),
          )}
        </ScrollView>
      </Sheet>
    </View>
  );
}
