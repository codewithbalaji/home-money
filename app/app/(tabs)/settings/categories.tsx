import type { CategoryRecord } from "@home-money/backend/api";
import { categoryColors } from "@home-money/backend/design";
import type { CategoryKind } from "@home-money/backend/supabase";
import { ArrowDown, ArrowUp } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { Button } from "../../../components/button";
import { CategoryIcon } from "../../../components/category-icon";
import { SegmentedControl } from "../../../components/segmented-control";
import { CategorySheet } from "../../../components/settings/category-sheet";
import { SettingsGroup } from "../../../components/settings/list";
import { SubScreen } from "../../../components/settings/sub-screen";
import { useToast } from "../../../components/toast";
import { settingsErrorKey } from "../../../lib/settings-screens/errors";
import {
  useCategories,
  useCreateCategory,
  useMoveCategory,
  useUpdateCategory,
} from "../../../lib/settings-screens/hooks";
import { useTheme } from "../../../lib/theme-provider";

function colorToken(groupKey: string) {
  const key = `cat-${groupKey}`;
  return (key in categoryColors ? key : "cat-other") as keyof typeof categoryColors;
}

export default function Categories() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const [kind, setKind] = useState<CategoryKind>("expense");
  const all = useCategories();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const move = useMoveCategory();
  const [editing, setEditing] = useState<CategoryRecord | null>(null);
  const [open, setOpen] = useState(false);

  const onError = (e: unknown) => toast.show({ message: t(settingsErrorKey(e)) });
  const list = (all.data ?? [])
    .filter((c) => c.kind === kind)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  return (
    <SubScreen title={t("mobileSettings.categories.title")}>
      <SegmentedControl
        options={[
          { value: "expense", label: t("mobileSettings.categories.expense") },
          { value: "income", label: t("mobileSettings.categories.income") },
        ]}
        value={kind}
        onChange={setKind}
      />
      <SettingsGroup>
        {list.map((c, i) => (
          <View
            key={c.id}
            className={`min-h-14 flex-row items-center gap-2 pl-4 ${
              i === list.length - 1 ? "" : "border-b border-border"
            }`}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                c.isArchived ? `${c.name}, ${t("mobileSettings.categories.hidden")}` : c.name
              }
              onPress={() => {
                setEditing(c);
                setOpen(true);
              }}
              className="min-h-14 flex-1 flex-row items-center gap-3"
            >
              <CategoryIcon category={{ icon: c.icon, color: colorToken(c.groupKey) }} />
              <View className="flex-1">
                <Text
                  className={`font-sans text-body ${c.isArchived ? "text-text-muted" : "text-text"}`}
                >
                  {c.name}
                </Text>
                {c.isArchived ? (
                  <Text className="font-sans text-small text-text-muted">
                    {t("mobileSettings.categories.hidden")}
                  </Text>
                ) : null}
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("mobileSettings.categories.moveUp", { name: c.name })}
              disabled={i === 0}
              onPress={() => move.mutate({ list, id: c.id, direction: "up" }, { onError })}
              className="h-12 w-12 items-center justify-center disabled:opacity-30"
            >
              <ArrowUp size={20} color={colors.text} strokeWidth={1.75} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("mobileSettings.categories.moveDown", { name: c.name })}
              disabled={i === list.length - 1}
              onPress={() => move.mutate({ list, id: c.id, direction: "down" }, { onError })}
              className="h-12 w-12 items-center justify-center disabled:opacity-30"
            >
              <ArrowDown size={20} color={colors.text} strokeWidth={1.75} />
            </Pressable>
          </View>
        ))}
        {list.length === 0 ? (
          <Text className="p-4 font-sans text-body text-text-muted">
            {all.isPending ? t("mobile.common.loading") : t("mobileSettings.categories.none")}
          </Text>
        ) : null}
      </SettingsGroup>
      <Button
        variant="secondary"
        label={t("mobileSettings.categories.add")}
        onPress={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <CategorySheet
        visible={open}
        category={editing}
        onClose={() => setOpen(false)}
        onToggleHidden={
          editing
            ? () =>
                update.mutate(
                  { id: editing.id, patch: { isArchived: !editing.isArchived } },
                  { onError },
                )
            : undefined
        }
        onSave={(v) =>
          editing
            ? update.mutate({ id: editing.id, patch: v }, { onError })
            : create.mutate({ kind, ...v, sortOrder: list.length }, { onError })
        }
      />
    </SubScreen>
  );
}
