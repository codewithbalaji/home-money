import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type LayoutChangeEvent, Text, View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";
import type { NetWorthView } from "../../lib/data/trend";
import { useSettings } from "../../lib/settings";
import { useTheme } from "../../lib/theme-provider";

const MINUS = "−";
const H = 100;
const PAD = 6;

/** SVG polyline points (flat, no fill) for the net-worth line; pure so it can be tested. */
export function linePoints(values: bigint[], width: number, height = H): [number, number][] {
  if (values.length === 0) return [];
  const nums = values.map(Number);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const step = values.length > 1 ? (width - PAD * 2) / (values.length - 1) : 0;
  return nums.map((v, i) => [
    values.length > 1 ? PAD + i * step : width / 2,
    max === min ? height / 2 : PAD + (1 - (v - min) / span) * (height - PAD * 2),
  ]);
}

/** Assets by kind - debts = net worth, plus the last months as a line. Gold in the household unit. */
export function NetWorthSection({
  view,
  goldQuantity,
}: {
  view: NetWorthView;
  /** e.g. "5 sovereign"; null when there is no gold. */
  goldQuantity: string | null;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const { colors } = useTheme();
  const [width, setWidth] = useState(280);
  const money = (m: bigint) => `${m < 0n ? MINUS : ""}${settings.money(m < 0n ? -m : m)}`;
  const pts = linePoints(
    view.points.map((p) => p.netMinor),
    width,
  );
  const month = (n: number) => t(`mobileMonths.m${n}`);
  const first = view.points[0];
  const last = view.points[view.points.length - 1];

  return (
    <View testID="net-worth" className="gap-3">
      <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
        {t("mobileReports.netWorth.title")}
      </Text>
      <View className="gap-1">
        <Text className="font-inter-medium text-small text-text-muted">
          {t("mobileReports.netWorth.net")}
        </Text>
        <Text
          testID="net-worth-net"
          className="font-inter-semibold text-stat text-text"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {money(view.netMinor)}
        </Text>
        <Text className="font-sans text-small text-text-muted">
          {t("mobileReports.netWorth.formula", {
            assets: money(view.assetsMinor),
            debts: money(view.debtsMinor),
          })}
        </Text>
        {view.changeMinor !== null && view.changeMinor !== 0n ? (
          <Text className="font-sans text-small text-text-muted">
            {`${view.changeMinor > 0n ? "↑" : "↓"} ${t("mobileReports.netWorth.change", {
              amount: money(view.changeMinor < 0n ? -view.changeMinor : view.changeMinor),
              months: view.points.length,
            })}`}
          </Text>
        ) : null}
      </View>

      <View className="rounded-card border border-border bg-surface">
        {view.byKind.map((k, i) => (
          <View
            key={k.kind}
            accessible
            accessibilityLabel={`${t(`mobileReports.assetKind.${k.kind}`)}, ${money(k.minor)}`}
            className={`min-h-12 flex-row items-center gap-3 px-4 py-2 ${i === view.byKind.length - 1 ? "" : "border-b border-border"}`}
          >
            <View className="flex-1">
              <Text className="font-sans text-body text-text">
                {t(`mobileReports.assetKind.${k.kind}`)}
              </Text>
              {k.kind === "gold" && goldQuantity ? (
                <Text className="font-sans text-small text-text-muted">{goldQuantity}</Text>
              ) : null}
            </View>
            <Text
              className="font-inter-medium text-body text-text"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {money(k.minor)}
            </Text>
          </View>
        ))}
        <View
          accessible
          accessibilityLabel={`${t("mobileReports.netWorth.debts")}, ${money(view.debtsMinor)}`}
          className="min-h-12 flex-row items-center gap-3 border-t border-border px-4 py-2"
        >
          <Text className="flex-1 font-sans text-body text-text">
            {t("mobileReports.netWorth.debts")}
          </Text>
          <Text
            className="font-inter-medium text-body text-text"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {`${MINUS}${settings.money(view.debtsMinor)}`}
          </Text>
        </View>
      </View>

      {view.points.length > 1 ? (
        <View
          testID="net-worth-chart"
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${t("mobileReports.netWorth.chartLabel")}. ${view.points
            .map((p) => `${month(p.month)} ${money(p.netMinor)}`)
            .join("; ")}`}
          className="gap-1 rounded-card border border-border bg-surface p-4"
          onLayout={(e: LayoutChangeEvent) =>
            setWidth(Math.max(e.nativeEvent.layout.width - 32, 100))
          }
        >
          <Svg width={width} height={H}>
            <Polyline
              points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
              fill="none"
              stroke={colors.primary}
              strokeWidth={2}
            />
            {pts.map(([x, y], i) => (
              <Circle key={`${x}-${y}-${i}`} cx={x} cy={y} r={3} fill={colors.primary} />
            ))}
          </Svg>
          <View className="flex-row justify-between">
            <Text className="font-sans text-small text-text-muted">
              {first ? month(first.month) : ""}
            </Text>
            <Text className="font-sans text-small text-text-muted">
              {last ? month(last.month) : ""}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
