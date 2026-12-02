import { todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { monthYear } from "../../lib/plan/format";
import { parseAmount } from "../../lib/plan/split";
import { whatIf } from "../../lib/plan/whatif";
import { useSettings } from "../../lib/settings";
import { AmountField } from "./fields";
import { Card } from "./plan-screen";

interface Props {
  outstandingMinor: bigint;
  interestRateBps: number | null;
  emiMinor: bigint | null;
}

/** "Closed by Aug 2027 if you add Rs 12,000/month": extra payment -> payoff date + interest saved. */
export function WhatIfCard(debt: Props) {
  const { t } = useTranslation();
  const settings = useSettings();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);
  const [text, setText] = useState("");
  const extra = parseAmount(text, currency) ?? 0n;
  const result = useMemo(() => whatIf(debt, extra, today), [debt, extra, today]);
  const money = (v: bigint) => settings.money(v, { ignoreHide: true });

  if (result.kind === "none") return null;
  const presets = debt.emiMinor
    ? [4n, 2n, 1n].map((d) => (debt.emiMinor as bigint) / d).filter((v) => v > 0n)
    : [];
  const when = result.kind === "ok" ? monthYear(result.payoffOn, settings.prefs.locale) : "";

  return (
    <Card>
      <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
        {t("mobilePlan.whatIf.title")}
      </Text>
      <AmountField label={t("mobilePlan.whatIf.extra")} value={text} onChange={setText} />
      <View className="flex-row flex-wrap gap-2">
        {presets.map((p) => (
          <Pressable
            key={p.toString()}
            accessibilityRole="button"
            onPress={() => setText(fromMinor(p, currency))}
            className="min-h-12 justify-center rounded-control border border-border bg-surface px-3"
          >
            <Text className="font-inter-medium text-small text-text">+{money(p)}</Text>
          </Pressable>
        ))}
      </View>
      {result.kind === "never" ? (
        <Text className="font-sans text-body text-danger">{t("mobilePlan.whatIf.never")}</Text>
      ) : (
        <View accessibilityLiveRegion="polite" className="gap-1">
          <Text className="font-inter-semibold text-body text-text">
            {extra > 0n
              ? t("mobilePlan.whatIf.closedBy", { date: when, amount: money(extra) })
              : t("mobilePlan.whatIf.closedByNow", { date: when })}
          </Text>
          {extra > 0n && result.interestSavedMinor > 0n ? (
            <Text className="font-sans text-body text-text-muted">
              {t("mobilePlan.whatIf.saves", {
                interest: money(result.interestSavedMinor),
                months: result.monthsSaved,
              })}
            </Text>
          ) : null}
        </View>
      )}
    </Card>
  );
}
