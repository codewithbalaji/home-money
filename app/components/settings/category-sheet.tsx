import type { CategoryRecord } from "@home-money/backend/api";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { iconByName } from "../../lib/icons";
import { CATEGORY_ICON_NAMES } from "../../lib/settings-screens/options";
import { useTheme } from "../../lib/theme-provider";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";

/** Add or edit a category: name + icon from the curated set (hide/unhide when editing). */
export function CategorySheet({
  visible,
  category,
  onSave,
  onToggleHidden,
  onClose,
}: {
  visible: boolean;
  category: CategoryRecord | null;
  onSave: (v: { name: string; icon: string }) => void;
  onToggleHidden?: (() => void) | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string>("coins");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(category?.name ?? "");
    setIcon(category?.icon ?? "coins");
    setError(null);
  }, [visible, category]);

  const submit = () => {
    if (!name.trim()) return setError(t("mobileSettings.common.required"));
    onSave({ name: name.trim(), icon });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={category ? t("mobileSettings.categories.edit") : t("mobileSettings.categories.add")}
    >
      <ScrollView keyboardShouldPersistTaps="handled">
        <View className="gap-4 pb-2">
          <TextField
            label={t("mobileSettings.categories.name")}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            error={error ?? undefined}
            autoCapitalize="words"
          />
          <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
            {CATEGORY_ICON_NAMES.map((n) => {
              const Icon = iconByName(n);
              const selected = n === icon;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="radio"
                  accessibilityLabel={n.replace(/-/g, " ")}
                  accessibilityState={{ selected }}
                  onPress={() => setIcon(n)}
                  className={`h-12 w-12 items-center justify-center rounded-control border ${
                    selected ? "border-primary bg-primary-soft" : "border-border bg-surface"
                  }`}
                >
                  <Icon
                    size={22}
                    strokeWidth={1.75}
                    color={selected ? colors.primary : colors.text}
                  />
                </Pressable>
              );
            })}
          </View>
          <Button label={t("mobile.common.save")} onPress={submit} />
          {category && onToggleHidden ? (
            <Button
              variant="ghost"
              label={
                category.isArchived
                  ? t("mobileSettings.categories.unhide")
                  : t("mobileSettings.categories.hide")
              }
              onPress={() => {
                onToggleHidden();
                onClose();
              }}
            />
          ) : null}
        </View>
      </ScrollView>
    </Sheet>
  );
}
