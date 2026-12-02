import { fromMinor } from "@home-money/backend/money";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { computeSplit, type SplitEdit, type SplitResult } from "../../lib/plan/split";
import { AmountField } from "./fields";

interface SplitCtx {
  currency: string;
  outstandingMinor: bigint;
  rateBps: number | null;
}

/** Amount + principal/interest state. Interest defaults to outstanding x rate / 12; both editable. */
export function useSplit(initialAmount: string, ctx: SplitCtx) {
  const [amountText, setAmountText] = useState(initialAmount);
  const [typed, setTyped] = useState<{ edited: SplitEdit; text: string }>({
    edited: "none",
    text: "",
  });
  const result: SplitResult = computeSplit(
    {
      amountText,
      interestText: typed.edited === "interest" ? typed.text : "",
      principalText: typed.edited === "principal" ? typed.text : "",
      edited: typed.edited,
    },
    ctx,
  );
  const show = (v: bigint | null) => (v === null ? "" : fromMinor(v, ctx.currency));
  return {
    amountText,
    setAmountText,
    result,
    interestText: typed.edited === "interest" ? typed.text : show(result.interest),
    principalText: typed.edited === "principal" ? typed.text : show(result.principal),
    setInterest: (text: string) => setTyped({ edited: "interest", text }),
    setPrincipal: (text: string) => setTyped({ edited: "principal", text }),
  };
}

export function SplitFields({ split }: { split: ReturnType<typeof useSplit> }) {
  const { t } = useTranslation();
  const err = split.result.error === "negative" ? t("mobilePlan.split.tooHigh") : undefined;
  return (
    <View className="gap-3">
      <Text className="font-sans text-small text-text-muted">{t("mobilePlan.split.hint")}</Text>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <AmountField
            label={t("mobilePlan.split.principal")}
            value={split.principalText}
            onChange={split.setPrincipal}
            error={err}
          />
        </View>
        <View className="flex-1">
          <AmountField
            label={t("mobilePlan.split.interest")}
            value={split.interestText}
            onChange={split.setInterest}
          />
        </View>
      </View>
    </View>
  );
}
