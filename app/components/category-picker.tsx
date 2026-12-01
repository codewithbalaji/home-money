import { FlashList } from "@shopify/flash-list";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import type { Category } from "../lib/types";
import { CategoryIcon } from "./category-icon";
import { Sheet } from "./sheet";

/** Most-used first (stable for ties, so seed order is the tiebreak). */
export function orderByFrequency(
  categories: Category[],
  counts: Record<string, number>,
): Category[] {
  return categories
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (counts[b.c.id] ?? 0) - (counts[a.c.id] ?? 0) || a.i - b.i)
    .map((x) => x.c);
}

export const FREQUENT_COUNT = 6;

function Chip({
  category,
  selected,
  onPress,
}: {
  category: Category;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={category.name}
      testID={`category-${category.id}`}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-2 rounded-control border px-2 ${
        selected ? "border-primary bg-primary-soft" : "border-border bg-surface"
      }`}
    >
      <CategoryIcon category={category} />
      <Text className="font-inter-medium text-small text-text">{category.name}</Text>
    </Pressable>
  );
}

/** Frequent chips first, "More ›" opens the full grid in a sheet. */
export function CategoryPicker({
  categories,
  counts,
  selectedId,
  onSelect,
}: {
  categories: Category[];
  counts: Record<string, number>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ordered = orderByFrequency(categories, counts);
  const frequent = ordered.slice(0, FREQUENT_COUNT);
  const rest = ordered.length - frequent.length;
  const selectedHidden = selectedId && !frequent.some((c) => c.id === selectedId);
  const selected = selectedHidden ? ordered.find((c) => c.id === selectedId) : undefined;
  const chips = selected ? [...frequent.slice(0, FREQUENT_COUNT - 1), selected] : frequent;

  return (
    <View className="gap-2">
      <Text className="font-inter-medium text-small text-text-muted">
        {t("mobile.category.frequent")}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {chips.map((c) => (
          <Chip
            key={c.id}
            category={c}
            selected={c.id === selectedId}
            onPress={() => onSelect(c.id)}
          />
        ))}
        {rest > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen(true)}
            className="min-h-12 justify-center rounded-control px-3"
          >
            <Text className="font-inter-medium text-small text-primary">
              {t("mobile.category.more")} ›
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t("mobile.category.all")}>
        <FlashList
          data={ordered}
          numColumns={2}
          keyExtractor={(c) => c.id}
          extraData={selectedId}
          renderItem={({ item }) => (
            <View className="p-1">
              <Chip
                category={item}
                selected={item.id === selectedId}
                onPress={() => {
                  onSelect(item.id);
                  setOpen(false);
                }}
              />
            </View>
          )}
        />
      </Sheet>
    </View>
  );
}
