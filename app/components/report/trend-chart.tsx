import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import type { TrendBar } from "../../lib/data/trend";
import { useSettings } from "../../lib/settings";
import { useTheme } from "../../lib/theme-provider";

const HEIGHT = 120;
const MINUS = "−";

/**
 * Last cycles, grouped bars: money in (income colour) vs out (outflow grey), net under each month.
 * Flat fills, no gradients. The chart is one labelled image; the table under it is the text
 * equivalent, so screen readers get every number.
 */
export function TrendChart({ bars }: { bars: TrendBar[] }) {
  const { t } = useTranslation();
  const settings = useSettings();
  const { colors } = useTheme();
  const month = (n: number) => t(`mobileMonths.m${n}`);
  const net = (m: bigint) =>
    `${m < 0n ? MINUS : "+"}${settings.money(m < 0n ? -m : m, { compact: true })}`;
  const summary = bars
    .map((b) =>
      t("mobileReports.trend.barLabel", {
        month: month(b.month),
        income: settings.money(b.inMinor),
        outflow: settings.money(b.outMinor),
        net: net(b.netMinor),
      }),
    )
    .join("; ");

  return (
    <View className="gap-4">
      <View
        testID="trend-chart"
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${t("mobileReports.trend.chartLabel")}. ${summary}`}
        importantForAccessibility="yes"
        className="gap-2 rounded-card border border-border bg-surface p-4"
      >
        <View className="flex-row items-end justify-between" style={{ height: HEIGHT }}>
          {bars.map((b) => (
            <View
              key={`${b.month}-${b.inMinor}`}
              className="flex-1 flex-row items-end justify-center gap-1"
            >
              <View
                testID={`trend-in-${b.month}`}
                style={{
                  width: 14,
                  height: Math.max(b.inRatio * HEIGHT, b.inMinor > 0n ? 2 : 0),
                  backgroundColor: colors.income,
                  borderRadius: 2,
                }}
              />
              <View
                testID={`trend-out-${b.month}`}
                style={{
                  width: 14,
                  height: Math.max(b.outRatio * HEIGHT, b.outMinor > 0n ? 2 : 0),
                  backgroundColor: colors.outflow,
                  borderRadius: 2,
                }}
              />
            </View>
          ))}
        </View>
        <View className="h-px bg-border" />
        <View className="flex-row justify-between">
          {bars.map((b) => (
            <View key={`l-${b.month}-${b.inMinor}`} className="flex-1 items-center">
              <Text className="font-inter-medium text-small text-text-muted">{month(b.month)}</Text>
              <Text
                className={`font-inter-medium text-small ${b.netMinor < 0n ? "text-text" : "text-income"}`}
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {net(b.netMinor)}
              </Text>
            </View>
          ))}
        </View>
        <View className="flex-row gap-4">
          <Legend color={colors.income} label={t("mobileReports.trend.in")} />
          <Legend color={colors.outflow} label={t("mobileReports.trend.out")} />
        </View>
      </View>

      <View testID="trend-table" accessibilityLabel={t("mobileReports.trend.tableLabel")}>
        <View className="flex-row gap-2 border-b border-border pb-1">
          <Text className="w-12 font-inter-medium text-small text-text-muted">
            {t("mobileReports.trend.month")}
          </Text>
          {(["in", "out", "net"] as const).map((k) => (
            <Text
              key={k}
              className="flex-1 text-right font-inter-medium text-small text-text-muted"
            >
              {t(`mobileReports.trend.${k}`)}
            </Text>
          ))}
        </View>
        {bars.map((b) => (
          <View key={`t-${b.month}-${b.inMinor}`} className="min-h-10 flex-row items-center gap-2">
            <Text className="w-12 font-inter-medium text-small text-text">{month(b.month)}</Text>
            <Cell text={settings.money(b.inMinor, { compact: true })} />
            <Cell text={settings.money(b.outMinor, { compact: true })} />
            <Cell text={net(b.netMinor)} strong />
          </View>
        ))}
      </View>
    </View>
  );
}

function Cell({ text, strong }: { text: string; strong?: boolean }) {
  return (
    <Text
      className={`flex-1 text-right text-small text-text ${strong ? "font-inter-semibold" : "font-sans"}`}
      style={{ fontVariant: ["tabular-nums"] }}
    >
      {text}
    </Text>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />
      <Text className="font-sans text-small text-text-muted">{label}</Text>
    </View>
  );
}
