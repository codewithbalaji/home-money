import { addDays, todayIn } from "@home-money/backend/dates";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { ChevronDown, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AmountKeypad } from "../components/amount-keypad";
import { Button } from "../components/button";
import { CategoryPicker } from "../components/category-picker";
import { SegmentedControl } from "../components/segmented-control";
import { Sheet } from "../components/sheet";
import { TextField } from "../components/text-field";
import { useToast } from "../components/toast";
import { amountMinor, canSave, type QuickAddForm, toInput } from "../lib/quick-add/form";
import { QUICK_ADD_IS_MOCK } from "../lib/quick-add/source";
import { useQuickAdd } from "../lib/quick-add/use-quick-add";
import { useSettings } from "../lib/settings";
import { useTheme } from "../lib/theme-provider";
import type { TxKind, Wallet } from "../lib/types";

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

export default function QuickAdd() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const toast = useToast();
  const { data, save, isSaving, undo } = useQuickAdd();
  const hapticsOn = true; // TODO(settings): member "haptics" preference

  const today = todayIn(settings.prefs.timezone);
  const [form, setForm] = useState<QuickAddForm>({
    kind: "expense",
    digits: "",
    categoryId: null,
    walletId: null,
    fromWalletId: null,
    toWalletId: null,
    memberId: "",
    occurredOn: today,
    note: "",
  });
  const [sheet, setSheet] = useState<SheetName>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const patch = (p: Partial<QuickAddForm>) => setForm((f) => ({ ...f, ...p }));

  // Prefill member + wallet once data arrives (me, my default wallet).
  useEffect(() => {
    if (!data) return;
    setForm((f) =>
      f.memberId
        ? f
        : {
            ...f,
            memberId: data.defaults.memberId,
            walletId: data.defaults.walletId,
            fromWalletId: data.defaults.walletId,
          },
    );
  }, [data]);

  const walletLabel = (w: Wallet | undefined) =>
    w
      ? t("mobile.wallet.label", { owner: w.ownerName, name: w.name })
      : t("mobile.quickAdd.pickWallet");
  const wallets = data?.wallets ?? [];
  const wallet = (id: string | null) => wallets.find((w) => w.id === id);
  const member = data?.members.find((m) => m.id === form.memberId);
  const categories = useMemo(
    () =>
      (data?.categories ?? []).filter(
        (c) => c.kind === (form.kind === "income" ? "income" : "expense"),
      ),
    [data, form.kind],
  );
  const category = categories.find((c) => c.id === form.categoryId);

  const kindOptions: { value: TxKind; label: string }[] = [
    { value: "expense", label: t("mobile.kind.expense") },
    { value: "income", label: t("mobile.kind.income") },
    { value: "transfer", label: t("mobile.kind.transfer") },
  ];

  const minor = amountMinor(form.digits, settings.prefs.currency);
  const shown = settings.money(minor, { ignoreHide: true });
  const ok = canSave(form);
  const transfer = form.kind === "transfer";

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const onSave = async () => {
    setFailed(false);
    try {
      const { id } = await save(toInput(form, settings.prefs.currency));
      if (hapticsOn)
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const message = transfer
        ? t("mobile.quickAdd.moved", {
            amount: shown,
            from: walletLabel(wallet(form.fromWalletId)),
            to: walletLabel(wallet(form.toWalletId)),
          })
        : t("mobile.quickAdd.added", { amount: shown, category: category?.name ?? "" });
      toast.show({ message, actionLabel: t("mobile.common.undo"), onAction: () => void undo(id) });
      patch({ digits: "", categoryId: null, note: "" });
      setNoteOpen(false);
    } catch {
      setFailed(true); // keep the form so nothing is lost
    }
  };

  const recentDays = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const dateLabel = (iso: string) =>
    iso === today ? t("mobile.quickAdd.today") : settings.date(iso);

  return (
    <View
      className="flex-1 bg-bg px-4"
      style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}
    >
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile.common.close")}
          onPress={close}
          className="h-12 w-12 items-center justify-center"
        >
          <CloseIcon />
        </Pressable>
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
          {noteOpen ? null : (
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
        {noteOpen ? (
          <TextField
            label={t("mobile.quickAdd.notePlaceholder")}
            value={form.note}
            onChangeText={(note) => patch({ note })}
          />
        ) : null}
        {failed ? (
          <Text accessibilityRole="alert" className="font-sans text-small text-danger">
            {t("mobile.quickAdd.error")}
          </Text>
        ) : null}
        {QUICK_ADD_IS_MOCK ? (
          <Text className="font-sans text-caption text-text-muted">
            {t("mobile.quickAdd.mockNotice")}
          </Text>
        ) : null}
      </ScrollView>

      <View className="gap-2">
        <AmountKeypad
          value={form.digits}
          onChange={(digits) => patch({ digits })}
          haptics={hapticsOn}
        />
        <Button
          label={t("mobile.quickAdd.save", { amount: shown })}
          onPress={onSave}
          disabled={!ok}
          loading={isSaving}
        />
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
          {recentDays.map((d) => (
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
