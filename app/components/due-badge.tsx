import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { type DueKind, dueState } from "../lib/plan/due";
import { useTheme } from "../lib/theme-provider";

/** Text badge: "Due in 3 days" (warning), "Overdue" / "Auction in 12 days" (danger). Never colour alone. */
export function DueBadge({ kind, daysLeft }: { kind: DueKind; daysLeft: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = dueState(kind, daysLeft);
  const tone = s.tone === "neutral" ? colors["text-muted"] : colors[s.tone];
  return (
    <View
      className="self-start rounded-control border px-2 py-1"
      style={{
        borderColor: tone,
        backgroundColor: s.tone === "neutral" ? "transparent" : `${tone}1F`,
      }}
    >
      <Text className="font-inter-medium text-caption" style={{ color: tone }}>
        {t(`mobilePlan.due.${s.label}`, { count: s.days })}
      </Text>
    </View>
  );
}
