import { todayIn } from "@home-money/backend/dates";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { Button } from "../../components/button";
import { useToast } from "../../components/toast";
import { TransactionForm } from "../../components/transaction-form";
import { isNetworkError } from "../../lib/data/mappers";
import { txKeys } from "../../lib/data/optimistic";
import { isOffline } from "../../lib/offline/queue";
import { formFromRecord, type QuickAddForm, toInput } from "../../lib/quick-add/form";
import { itemFromInput, useQuickAdd } from "../../lib/quick-add/use-quick-add";
import { useSettings } from "../../lib/settings";

const EMPTY: QuickAddForm = {
  kind: "expense",
  digits: "",
  categoryId: null,
  walletId: null,
  fromWalletId: null,
  toWalletId: null,
  memberId: "",
  occurredOn: "",
  note: "",
};

/** Edit a transaction: the Quick Add form, prefilled. Save, or delete with Undo. */
export default function EditTransaction() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const settings = useSettings();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, source, update, remove, restore } = useQuickAdd();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);

  const record = useQuery({
    queryKey: txKeys.detail(id),
    queryFn: () => source.get(id),
    enabled: !!id,
  });
  const [form, setForm] = useState<QuickAddForm>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const patch = (p: Partial<QuickAddForm>) => setForm((f) => ({ ...f, ...p }));

  useEffect(() => {
    if (record.data && !loaded) {
      setForm(formFromRecord(record.data, currency));
      setLoaded(true);
    }
  }, [record.data, loaded, currency]);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const fail = (e: unknown) =>
    setError(isNetworkError(e) ? t("mobileForm.noInternet") : t("mobileForm.saveFailed"));
  /** The row as the lists currently show it, so totals can be patched optimistically. */
  const before = () => (record.data ? itemFromInput(record.data.id, record.data, data) : undefined);

  const onSave = async () => {
    const prior = before();
    if (!prior) return;
    setError(null);
    const saving = update({ id, input: toInput(form, currency), before: prior });
    if (isOffline()) {
      // Queued: the lists already show the edit; it syncs when the connection is back.
      saving.catch(() => {});
      toast.show({ message: t("mobileP4.queued.saved") });
      close();
      return;
    }
    try {
      await saving;
      toast.show({ message: t("mobileForm.updated") });
      close();
    } catch (e) {
      fail(e); // keep the form so nothing is lost
    }
  };

  const onDelete = async () => {
    const prior = before();
    setError(null);
    const removing = remove({ id, item: prior });
    if (isOffline()) removing.catch(() => {});
    try {
      if (!isOffline()) await removing;
      toast.show({
        message: t("mobileForm.deleted"),
        actionLabel: t("mobile.common.undo"),
        onAction: () => void restore(id).catch(() => {}),
      });
      close();
    } catch (e) {
      fail(e);
    }
  };

  if (!loaded) {
    return (
      <View className="flex-1 items-center justify-center bg-bg px-4">
        <Text className="font-sans text-body text-text-muted">
          {record.isError ? t("mobileForm.loadFailed") : t("mobile.common.loading")}
        </Text>
      </View>
    );
  }

  return (
    <TransactionForm
      data={data}
      form={form}
      patch={patch}
      today={today}
      onClose={close}
      submitLabel={t("mobileForm.saveChanges")}
      onSubmit={onSave}
      error={error}
      footer={<Button label={t("mobileForm.delete")} variant="secondary" onPress={onDelete} />}
    />
  );
}
