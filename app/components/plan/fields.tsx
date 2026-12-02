import { parseIsoDate, toIsoDate } from "@home-money/backend/dates";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { ChevronDown } from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useSettings } from "../../lib/settings";
import { useTheme } from "../../lib/theme-provider";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";

export interface Option<T extends string> {
  value: T;
  label: string;
}

/** Label + current value; tapping opens a bottom sheet of options (no native pickers). */
export function SelectField<T extends string>({
  label,
  options,
  value,
  onChange,
  placeholder,
  clearLabel,
  error,
}: {
  label: string;
  options: Option<T>[];
  value: T | null | undefined;
  onChange: (v: T | null) => void;
  placeholder?: string;
  /** When set, adds a first option that clears the value. */
  clearLabel?: string;
  error?: string | undefined;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View className="gap-1">
      <Text className="font-inter-medium text-small text-text">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: current?.label ?? placeholder ?? "" }}
        onPress={() => setOpen(true)}
        className={`min-h-12 flex-row items-center justify-between rounded-control border bg-surface-muted px-3 ${
          error ? "border-danger" : "border-border"
        }`}
      >
        <Text
          numberOfLines={1}
          className={`flex-1 font-sans text-body ${current ? "text-text" : "text-text-muted"}`}
        >
          {current?.label ?? placeholder ?? ""}
        </Text>
        <ChevronDown size={18} strokeWidth={1.75} color={colors["text-muted"]} />
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {error}
        </Text>
      ) : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        <ScrollView>
          {clearLabel ? (
            <OptionRow
              label={clearLabel}
              selected={value == null}
              onPress={() => {
                onChange(null);
                setOpen(false);
              }}
            />
          ) : null}
          {options.map((o) => (
            <OptionRow
              key={o.value}
              label={o.label}
              selected={o.value === value}
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
            />
          ))}
        </ScrollView>
      </Sheet>
    </View>
  );
}

function OptionRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`min-h-12 justify-center rounded-control px-3 ${selected ? "bg-primary-soft" : ""}`}
    >
      <Text className="font-inter-medium text-body text-text">{label}</Text>
    </Pressable>
  );
}

function isoToDate(iso: string): Date {
  const { y, m, d } = parseIsoDate(iso);
  return new Date(y, m - 1, d);
}

/** Date row: shows the date in the member's format; Android date dialog on tap. */
export function DateField({
  label,
  value,
  onChange,
  today,
  clearable,
  error,
}: {
  label: string;
  value: string | null;
  onChange: (iso: string | null) => void;
  today: string;
  clearable?: boolean;
  error?: string | undefined;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const open = () => {
    if (Platform.OS !== "android") return;
    DateTimePickerAndroid.open({
      value: isoToDate(value ?? today),
      mode: "date",
      onChange: (event, date) => {
        if (event.type === "set" && date) {
          onChange(toIsoDate(date.getFullYear(), date.getMonth() + 1, date.getDate()));
        }
      },
    });
  };
  return (
    <View className="gap-1">
      <Text className="font-inter-medium text-small text-text">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={open}
          className={`min-h-12 flex-1 justify-center rounded-control border bg-surface-muted px-3 ${
            error ? "border-danger" : "border-border"
          }`}
        >
          <Text className={`font-sans text-body ${value ? "text-text" : "text-text-muted"}`}>
            {value ? settings.date(value) : t("mobilePlan.form.notSet")}
          </Text>
        </Pressable>
        {clearable && value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("mobilePlan.form.clearDate", { field: label })}
            onPress={() => onChange(null)}
            className="min-h-12 justify-center px-3"
          >
            <Text className="font-inter-medium text-small text-primary">
              {t("mobilePlan.form.clear")}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function SwitchRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View className="min-h-14 flex-row items-center justify-between gap-3">
      <View className="flex-1">
        <Text className="font-inter-medium text-body text-text">{label}</Text>
        {hint ? <Text className="font-sans text-small text-text-muted">{hint}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

/** Decimal amount input (paise allowed). Value is the typed text; parse with `parseAmount`. */
export function AmountField({
  label,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  hint?: ReactNode;
}) {
  return (
    <View className="gap-1">
      <TextField
        label={label}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ""))}
        keyboardType="decimal-pad"
        inputMode="decimal"
        error={error}
      />
      {hint}
    </View>
  );
}
