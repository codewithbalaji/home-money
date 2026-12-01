import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { monthYear } from "../../lib/plan/format";
import { useSettings } from "../../lib/settings";
import { useTheme } from "../../lib/theme-provider";

/** Month-end outstanding as flat bars (no chart lib needed; 12 bars max). */
export function OutstandingChart({
  points,
}: {
  points: { month: string; outstandingMinor: bigint }[];
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const { colors } = useTheme();
  if (points.length < 2) return null;
  let max = 1n;
  for (const p of points) if (p.outstandingMinor > max) max = p.outstandingMinor;
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;
  const locale = settings.prefs.locale;
  return (
    <View
      accessible
      accessibilityLabel={t("mobilePlan.loan.chartLabel", {
        from: settings.money(first.outstandingMinor, { ignoreHide: true }),
        to: settings.money(last.outstandingMinor, { ignoreHide: true }),
      })}
      className="gap-2"
    >
      <View className="h-24 flex-row items-end gap-1">
        {points.map((p) => (
          <View
            key={p.month}
            className="flex-1 rounded-t-control"
            style={{
              height: `${Math.max(4, Number((p.outstandingMinor * 100n) / max))}%`,
              backgroundColor: colors.primary,
            }}
          />
        ))}
      </View>
      <View className="flex-row justify-between">
        <Text className="font-sans text-caption text-text-muted">
          {monthYear(first.month, locale)}
        </Text>
        <Text className="font-sans text-caption text-text-muted">
          {monthYear(last.month, locale)}
        </Text>
      </View>
    </View>
  );
}
