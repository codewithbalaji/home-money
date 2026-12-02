import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

export interface Delta {
  direction: "up" | "down" | "same";
  percent: number;
  /** Period label, e.g. "Nov". */
  period: string;
}

/** Label · big number · delta vs the previous period (text + arrow, never colour alone). */
export function StatBlock({
  label,
  children,
  delta,
}: {
  label: string;
  /** Usually an `AmountText` with size "stat" or "hero". */
  children: ReactNode;
  delta?: Delta;
}) {
  const { t } = useTranslation();
  const arrow = delta?.direction === "up" ? "↑" : delta?.direction === "down" ? "↓" : "";
  return (
    <View className="gap-1">
      <Text className="font-inter-medium text-small text-text-muted">{label}</Text>
      {children}
      {delta ? (
        <Text className="font-sans text-small text-text-muted">
          {arrow} {t("mobile.stat.vsPrevious", { ...delta })}
        </Text>
      ) : null}
    </View>
  );
}
