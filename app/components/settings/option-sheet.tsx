import { Check } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useTheme } from "../../lib/theme-provider";
import { Sheet } from "../sheet";
import { Row } from "./list";

export interface Option<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

/** Bottom sheet list of single-choice options; optional search box for long lists. */
export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onSelect,
  onClose,
  searchable,
}: {
  visible: boolean;
  title: string;
  options: Option<T>[];
  value: T | null;
  onSelect: (v: T) => void;
  onClose: () => void;
  searchable?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {searchable ? (
        <TextInput
          accessibilityLabel={t("mobileSettings.common.search")}
          placeholder={t("mobileSettings.common.search")}
          placeholderTextColor={colors["text-muted"]}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          className="mb-2 min-h-12 rounded-control border border-border bg-surface-muted px-3 font-sans text-body text-text"
        />
      ) : null}
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 420 }}>
        {shown.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={o.hint ? `${o.label}, ${o.hint}` : o.label}
              onPress={() => {
                onSelect(o.value);
                onClose();
                setQuery("");
              }}
              className="min-h-12 flex-row items-center gap-3 rounded-control px-2 active:bg-surface-muted"
            >
              <View className="flex-1 py-2">
                <Text className="font-sans text-body text-text">{o.label}</Text>
                {o.hint ? (
                  <Text className="font-sans text-small text-text-muted">{o.hint}</Text>
                ) : null}
              </View>
              {selected ? <Check size={20} color={colors.primary} strokeWidth={2} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

/** A settings row that opens an OptionSheet and shows the current choice. */
export function PickerRow<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
  searchable,
  hint,
  last,
  testID,
}: {
  label: string;
  options: Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
  disabled?: boolean;
  searchable?: boolean;
  hint?: string;
  last?: boolean;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label;
  return (
    <>
      <Row
        label={label}
        value={current}
        hint={hint}
        disabled={disabled}
        onPress={() => setOpen(true)}
        last={last}
        testID={testID}
      />
      <OptionSheet
        visible={open}
        title={label}
        options={options}
        value={value}
        onSelect={onChange}
        onClose={() => setOpen(false)}
        searchable={searchable}
      />
    </>
  );
}
