"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  createTransactionAction,
  deleteTransactionAction,
  type TxnInputData,
} from "@/app/(app)/actions";
import { QueryProvider } from "@/components/query-provider";

import { TransactionFields } from "@/components/quick-add/transaction-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useLookups } from "@/lib/lookups";
import {
  type FieldErrors,
  type FormDefaults,
  type FormState,
  initialState,
  parseForm,
  pickDefaultWallet,
  stateAfterAdd,
} from "@/lib/quick-add";
import { useSettings } from "@/lib/settings";

export interface QuickAddDefaults extends Omit<FormDefaults, "today"> {
  timezone: string;
}

function QuickAddDialogInner({
  open,
  onOpenChange,
  defaults,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaults: QuickAddDefaults;
  today: string;
}) {
  const t = useTranslations("webQuickAdd");
  const { money, prefs } = useSettings();
  const router = useRouter();
  const queryClient = useQueryClient();
  const lookups = useLookups(open);
  const [state, setState] = useState<FormState>(() => initialState({ ...defaults, today }));
  const [errors, setErrors] = useState<FieldErrors>({});

  // Once wallets load, make sure the default wallet exists (preference may be stale).
  const wallets = lookups.data?.wallets;
  useEffect(() => {
    if (!wallets) return;
    setState((s) =>
      wallets.some((w) => w.id === s.walletId)
        ? s
        : { ...s, walletId: pickDefaultWallet(wallets, defaults.walletId) },
    );
  }, [wallets, defaults.walletId]);

  const undo = async (id: string) => {
    try {
      await deleteTransactionAction(id);
      toast(t("undone"));
      router.refresh();
    } catch {
      toast.error(t("undoFailed"));
    }
  };

  const mutation = useMutation({
    mutationFn: (input: TxnInputData) => createTransactionAction(input),
    onSuccess: (rec, input) => {
      const category = lookups.data?.categories.find((c) => c.id === input.categoryId)?.name;
      const amount = money(rec.amountMinor);
      toast(category ? t("added", { amount, category }) : t("addedTransfer", { amount }), {
        duration: 5000,
        action: { label: t("undo"), onClick: () => void undo(rec.id) },
      });
      void queryClient.invalidateQueries({ queryKey: ["lookups"] });
      router.refresh();
    },
    onError: () => toast.error(t("failed")),
  });

  const submit = (another: boolean) => {
    const parsed = parseForm(state, prefs.currency);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    const d = parsed.data;
    // Optimistic: the dialog closes (or resets) at once; failures come back as a toast.
    mutation.mutate({
      kind: d.kind,
      amountMinor: d.amount,
      occurredOn: d.occurredOn,
      walletId: d.walletId,
      memberId: d.memberId ?? defaults.memberId,
      toWalletId: d.toWalletId ?? null,
      categoryId: d.categoryId ?? null,
      paymentMethod: d.kind === "transfer" ? undefined : d.paymentMethod,
      note: d.note ? d.note : null,
    });
    if (another) {
      setState(stateAfterAdd(state));
      requestAnimationFrame(() => document.getElementById("qa-amount")?.focus());
    } else {
      onOpenChange(false);
      setState(initialState({ ...defaults, walletId: state.walletId, today }, state.kind));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
        >
          {lookups.isError ? (
            <p role="alert" className="text-small text-danger">
              {t("loadFailed")}
            </p>
          ) : lookups.data ? (
            <TransactionFields
              idPrefix="qa"
              state={state}
              errors={errors}
              lookups={lookups.data}
              autoFocusAmount
              onChange={(patch) => setState((s) => ({ ...s, ...patch }))}
            />
          ) : (
            <div className="flex flex-col gap-3" aria-hidden="true">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!lookups.data}
              onClick={() => submit(true)}
            >
              {t("addAnother")}
            </Button>
            <Button type="submit" disabled={!lookups.data}>
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function QuickAddDialog(props: Parameters<typeof QuickAddDialogInner>[0]) {
  return (
    <QueryProvider>
      <QuickAddDialogInner {...props} />
    </QueryProvider>
  );
}
