import { todayIn } from "@home-money/backend/dates";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "../components/toast";
import { TransactionForm } from "../components/transaction-form";
import { isNetworkError } from "../lib/data/mappers";
import { amountMinor, type QuickAddForm, toInput } from "../lib/quick-add/form";
import { itemFromInput, useQuickAdd } from "../lib/quick-add/use-quick-add";
import { useSettings } from "../lib/settings";

export default function QuickAdd() {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const toast = useToast();
  const { data, create, remove } = useQuickAdd();
  const currency = settings.prefs.currency;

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
  const [error, setError] = useState<string | null>(null);
  const patch = (p: Partial<QuickAddForm>) => setForm((f) => ({ ...f, ...p }));
  const formRef = useRef(form);
  formRef.current = form;

  // Prefill me + my default wallet (and the Move source) once reference data arrives.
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

  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const onSave = () => {
    const submitted = form;
    const input = toInput(submitted, currency);
    const wallet = (id: string | null) => {
      const w = data?.wallets.find((x) => x.id === id);
      return w ? t("mobile.wallet.label", { owner: w.ownerName, name: w.name }) : "";
    };
    const amount = settings.money(amountMinor(submitted.digits, currency), { ignoreHide: true });
    const message =
      submitted.kind === "transfer"
        ? t("mobile.quickAdd.moved", {
            amount,
            from: wallet(submitted.fromWalletId),
            to: wallet(submitted.toWalletId),
          })
        : t("mobile.quickAdd.added", {
            amount,
            category: data?.categories.find((c) => c.id === submitted.categoryId)?.name ?? "",
          });

    // Optimistic: lists and totals already changed; reset now so "add another" is instant.
    const { id, done: saving } = create(input);
    setError(null);
    if (settings.me.haptics) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setForm((f) => ({ ...f, digits: "", categoryId: null, note: "" }));
    toast.show({
      message,
      actionLabel: t("mobile.common.undo"),
      onAction: () => {
        // Undo = soft delete by the client id; queued behind the create when offline.
        remove({ id, item: itemFromInput(id, input, data) }).catch(() => {});
      },
    });
    saving.catch((e: unknown) => {
      // Rolled back by the mutation; give the entry back (unless a new one was started) and say why.
      setForm((f) =>
        f.digits === "" ? { ...submitted, memberId: f.memberId || submitted.memberId } : f,
      );
      const text = isNetworkError(e) ? t("mobileForm.noInternet") : t("mobile.quickAdd.error");
      setError(text);
      toast.show({ message: text });
    });
  };

  return (
    <TransactionForm
      data={data}
      form={form}
      patch={patch}
      today={today}
      onClose={close}
      submitLabel={t("mobile.quickAdd.save", {
        amount: settings.money(amountMinor(form.digits, currency), { ignoreHide: true }),
      })}
      onSubmit={onSave}
      error={error}
    />
  );
}
