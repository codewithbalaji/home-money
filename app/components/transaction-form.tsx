import { addDays, type IsoDate, parseIsoDate, toIsoDate } from "@home-money/backend/dates";
import { currencyDecimals } from "@home-money/backend/money";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { ChevronDown, X } from "lucide-react-native";
import { type ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { amountMinor, canSave, noteMissing, type QuickAddForm } from "../lib/quick-add/form";
import type { QuickAddData } from "../lib/quick-add/types";
import { useSettings } from "../lib/settings";
import { useTheme } from "../lib/theme-provider";
import type { TxKind, Wallet } from "../lib/types";
import { AmountKeypad } from "./amount-keypad";
import { Button } from "./button";
import { CategoryPicker } from "./category-picker";
import { SegmentedControl } from "./segmented-control";
import { Sheet } from "./sheet";
import { TextField } from "./text-field";

type SheetName = "who" | "date" | "from" | "to" | null;

function Field({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-12 flex-row items-center gap-1 rounded-control border border-border bg-surface px-3"
    >
      <Text numberOfLines={1} className="font-inter-medium text-small text-text">
        {label}
      </Text>
      <ChevronDown size={16} strokeWidth={1.75} color={colors["text-muted"]} />
    </Pressable>
  );
}

function Option({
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

function isoToDate(iso: IsoDate): Date {
  const { y, m, d } = parseIsoDate(iso);
  return new Date(y, m - 1, d);
}

/** Android date dialog (the app is Android-only). */
function pickDate(current: IsoDate, today: IsoDate, onPick: (iso: IsoDate) => void) {
  if (Platform.OS !== "android") return;
  DateTimePickerAndroid.open({
    value: isoToDate(current),
    maximumDate: isoToDate(today),
    mode: "date",
    onChange: (event, date) => {
      if (event.type === "set" && date) {
        onPick(toIsoDate(date.getFullYear(), date.getMonth() + 1, date.getDate()));
      }
    },
  });
}

export interface TransactionFormProps {
  data: QuickAddData | undefined;
  form: QuickAddForm;
  patch: (p: Partial<QuickAddForm>) => void;
  today: IsoDate;
  title?: string;
  onClose: () => void;
  submitLabel: string;
  onSubmit: () => void;
  submitting?: boolean;
  /** Shown above the keypad (e.g. "No internet — try again"). */
  error?: string | null;
  /** Rendered under the submit button (edit screen: Delete). */
  footer?: ReactNode;
  noteOpenInitially?: boolean;
}

/** Keypad-first transaction form, shared by Quick Add and the edit modal. */
export function TransactionForm({
  data,
  form,
  patch,
  today,
  title,
  onClose,
  submitLabel,
  onSubmit,
  submitting,
  error,
  footer,
  noteOpenInitially = false,
}: TransactionFormProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const [sheet, setSheet] = useState<SheetName>(null);
  const [noteOpen, setNoteOpen] = useState(noteOpenInitially || form.note !== "");

  const currency = settings.prefs.currency;
  const rule = data?.requireNoteAboveMinor ?? null;
  const needsNote = noteMissing(form, currency, rule);
  const showNote = noteOpen || needsNote || form.note !== "";
  const transfer = form.kind === "transfer";
  const wallets = data?.wallets ?? [];
  const wallet = (id: string | null) => wallets.find((w) => w.id === id);
  const walletLabel = (w: Wallet | undefined) =>
    w
      ? t("mobile.wallet.label", { owner: w.ownerName, name: w.name })
      : t("mobile.quickAdd.pickWallet");
  const member = data?.members.find((m) => m.id === form.memberId);
  const categories = useMemo(
    () =>
      (data?.categories ?? []).filter(
        (c) => c.kind === (form.kind === "income" ? "income" : "expense"),
      ),
    [data, form.kind],
  );

  const kindOptions: { value: TxKind; label: string }[] = [
    { value: "expense", label: t("mobile.kind.expense") },
    { value: "income", label: t("mobile.kind.income") },
    { value: "transfer", label: t("mobile.kind.transfer") },
  ];
  const shown = settings.money(amountMinor(form.digits, currency), { ignoreHide: true });
  const ok = canSave(form, { currency, requireNoteAboveMinor: rule });
  const yesterday = addDays(today, -1);
  const dateLabel = (iso: string) =>
    iso === today
      ? t("mobile.quickAdd.today")
      : iso === yesterday
        ? t("mobileForm.yesterday")
        : settings.date(iso);

  return (
    <View
      className="flex-1 bg-bg px-4"
      style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}
    >
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile.common.close")}
          onPress={onClose}
          className="h-12 w-12 items-center justify-center"
        >
          <CloseIcon />
        </Pressable>
        {title ? (
          <Text accessibilityRole="header" className="font-inter-semibold text-section text-text">
            {title}
          </Text>
        ) : null}
        <View className="flex-1">
          <SegmentedControl
            options={kindOptions}
            value={form.kind}
            onChange={(kind) => patch({ kind, categoryId: null })}
          />
        </View>
      </View>

      <View className="items-center py-3" accessibilityLabel={t("mobile.quickAdd.amountLabel")}>
        <Text
          className={`font-inter-semibold text-hero ${form.digits ? "text-text" : "text-text-muted"}`}
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {shown}
          {form.digits.endsWith(".") ? "." : ""}
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 pb-3"
        keyboardShouldPersistTaps="handled"
      >
        {transfer ? (
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-inter-medium text-small text-text-muted">
              {t("mobile.quickAdd.from")}
            </Text>
            <Field
              label={walletLabel(wallet(form.fromWalletId))}
              onPress={() => setSheet("from")}
            />
            <Text className="font-inter-medium text-small text-text-muted">
              {t("mobile.quickAdd.to")}
            </Text>
            <Field label={walletLabel(wallet(form.toWalletId))} onPress={() => setSheet("to")} />
          </View>
        ) : (
          <CategoryPicker
            categories={categories}
            counts={data?.frequency ?? {}}
            selectedId={form.categoryId}
            onSelect={(id) => patch({ categoryId: id })}
          />
        )}
        <View className="flex-row flex-wrap gap-2">
          {transfer ? null : (
            <Field
              label={`${member?.name ?? ""} · ${walletLabel(wallet(form.walletId))}`}
              onPress={() => setSheet("who")}
            />
          )}
          <Field label={dateLabel(form.occurredOn)} onPress={() => setSheet("date")} />
          {showNote ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setNoteOpen(true)}
              className="min-h-12 justify-center px-2"
            >
              <Text className="font-inter-medium text-small text-primary">
                + {t("mobile.quickAdd.note")}
              </Text>
            </Pressable>
          )}
        </View>
        {showNote ? (
          <View className="gap-1">
            <TextField
              label={t("mobile.quickAdd.notePlaceholder")}
              value={form.note}
              onChangeText={(note) => patch({ note })}
            />
            {needsNote && rule !== null ? (
              <Text accessibilityRole="alert" className="font-sans text-small text-text-muted">
                {t("mobileForm.noteRequired", {
                  amount: settings.money(rule, { ignoreHide: true }),
                })}
              </Text>
            ) : null}
          </View>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" className="font-sans text-small text-danger">
            {error}
          </Text>
        ) : null}
      </ScrollView>

      <View className="gap-2">
        <AmountKeypad
          value={form.digits}
          onChange={(digits) => patch({ digits })}
          decimals={currencyDecimals(currency)}
          haptics={settings.me.haptics}
        />
        <Button label={submitLabel} onPress={onSubmit} disabled={!ok} loading={submitting} />
        {footer}
      </View>

      <Sheet
        visible={sheet === "who"}
        onClose={() => setSheet(null)}
        title={t("mobile.quickAdd.pickMember")}
      >
        <ScrollView>
          {data?.members.map((m) => (
            <Option
              key={m.id}
              label={m.name}
              selected={m.id === form.memberId}
              onPress={() => patch({ memberId: m.id })}
            />
          ))}
          <Text className="mt-3 mb-1 font-inter-semibold text-section text-text">
            {t("mobile.quickAdd.pickWallet")}
          </Text>
          {wallets.map((w) => (
            <Option
              key={w.id}
              label={walletLabel(w)}
              selected={w.id === form.walletId}
              onPress={() => {
                patch({ walletId: w.id });
                setSheet(null);
              }}
            />
          ))}
        </ScrollView>
      </Sheet>
      <Sheet
        visible={sheet === "date"}
        onClose={() => setSheet(null)}
        title={t("mobile.quickAdd.date")}
      >
        <ScrollView>
          {[today, yesterday].map((d) => (
            <Option
              key={d}
              label={dateLabel(d)}
              selected={d === form.occurredOn}
              onPress={() => {
                patch({ occurredOn: d });
                setSheet(null);
              }}
            />
          ))}
          <Option
            label={t("mobileForm.pickDate")}
            selected={form.occurredOn !== today && form.occurredOn !== yesterday}
            onPress={() => {
              setSheet(null);
              pickDate(form.occurredOn, today, (occurredOn) => patch({ occurredOn }));
            }}
          />
        </ScrollView>
      </Sheet>
      {(["from", "to"] as const).map((side) => (
        <Sheet
          key={side}
          visible={sheet === side}
          onClose={() => setSheet(null)}
          title={t(side === "from" ? "mobile.quickAdd.from" : "mobile.quickAdd.to")}
        >
          <ScrollView>
            {wallets.map((w) => {
              const key = side === "from" ? "fromWalletId" : "toWalletId";
              return (
                <Option
                  key={w.id}
                  label={walletLabel(w)}
                  selected={w.id === form[key]}
                  onPress={() => {
                    patch({ [key]: w.id });
                    setSheet(null);
                  }}
                />
              );
            })}
          </ScrollView>
        </Sheet>
      ))}
    </View>
  );
}

function CloseIcon() {
  const { colors } = useTheme();
  return <X size={24} strokeWidth={1.75} color={colors.text} />;
}
