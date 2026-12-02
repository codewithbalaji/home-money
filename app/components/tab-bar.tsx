import { type Tabs, useRouter } from "expo-router";
import {
  ChartNoAxesColumn,
  House,
  type LucideIcon,
  Plus,
  Settings,
  Target,
} from "lucide-react-native";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { floatingShadow } from "../lib/theme";
import { useTheme } from "../lib/theme-provider";

const TABS: Record<string, { icon: LucideIcon; label: string }> = {
  index: { icon: House, label: "mobile.tabs.home" },
  report: { icon: ChartNoAxesColumn, label: "mobile.tabs.report" },
  plan: { icon: Target, label: "mobile.tabs.plan" },
  settings: { icon: Settings, label: "mobile.tabs.settings" },
};
/** Order on screen; the FAB sits between the 2nd and 3rd. */
const ORDER = ["index", "report", "plan", "settings"] as const;

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** Home · Report · (+) · Plan · Settings. The + is a FAB that opens Quick Add as a modal. */
export function TabBar({ state, emitter, navigateToTab }: BarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const item = (name: (typeof ORDER)[number]) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return null;
    const focused = state.routes[state.index]?.name === name;
    const { icon: Icon, label } = TABS[name] as (typeof TABS)[string];
    return (
      <Pressable
        key={name}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        onPress={() => {
          const event = emitter.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
        className="min-h-12 flex-1 items-center justify-center gap-1"
      >
        <Icon
          size={24}
          strokeWidth={1.75}
          color={focused ? colors.primary : colors["text-muted"]}
        />
        <Text
          className={`font-inter-medium text-caption ${focused ? "text-primary" : "text-text-muted"}`}
        >
          {t(label)}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      className="flex-row items-center border-t border-border bg-surface"
      style={{ height: 64 + insets.bottom, paddingBottom: insets.bottom }}
    >
      {item("index")}
      {item("report")}
      <View className="flex-1 items-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile.tabs.add")}
          onPress={() => router.push("/add")}
          className="h-14 w-14 items-center justify-center rounded-full bg-primary active:bg-primary-hover"
          style={floatingShadow}
        >
          <Plus size={28} strokeWidth={1.75} color={colors["on-primary"]} />
        </Pressable>
      </View>
      {item("plan")}
      {item("settings")}
    </View>
  );
}
