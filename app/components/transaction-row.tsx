import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import type { TransactionItem } from "../lib/types";
import { AmountText } from "./amount-text";
import { CategoryIcon } from "./category-icon";

export function TransactionRow({
  tx,
  onPress,
  pending = false,
}: {
  tx: TransactionItem;
  onPress?: () => void;
  /** Saved on this phone, not synced yet. */
  pending?: boolean;
}) {
  const { t } = useTranslation();
  const title = tx.category?.name ?? t("mobile.kind.transfer");
  const meta = [tx.memberName, tx.walletLabel].join(" · ");
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-3 py-2 active:bg-surface-muted"
    >
      <CategoryIcon category={tx.category ?? { icon: "wallet", color: "cat-other" }} />
      <View className="flex-1">
        <Text numberOfLines={1} className="font-inter-medium text-body text-text">
          {tx.note ? `${title} · ${tx.note}` : title}
        </Text>
        <Text numberOfLines={1} className="font-sans text-small text-text-muted">
          {meta}
        </Text>
      </View>
      {pending ? (
        <View className="rounded-control border border-warning px-2 py-1">
          <Text className="font-inter-medium text-caption text-warning">
            {t("mobileP4.pending")}
          </Text>
        </View>
      ) : null}
      <AmountText minor={tx.amountMinor} kind={tx.kind} />
    </Pressable>
  );
}
