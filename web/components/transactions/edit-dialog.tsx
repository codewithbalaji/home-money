"use client";

import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState } from "react";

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
import { type FieldErrors, type FormState, parseForm } from "@/lib/quick-add";
import { useSettings } from "@/lib/settings";
import type { TxnRow } from "@/lib/transactions";

export type EditValues = ReturnType<typeof toPatch>;

function toState(r: TxnRow, currency: string): FormState {
  return {
    kind: r.kind,
    amount: fromMinor(BigInt(r.amountMinor), currency),
    categoryId: r.categoryId ?? "",
    walletId: r.walletId,
    toWalletId: r.toWalletId ?? "",
    memberId: r.memberId,
    occurredOn: r.occurredOn,
    paymentMethod: r.paymentMethod,
    note: r.note ?? "",
  };
}

function toPatch(d: Extract<ReturnType<typeof parseForm>, { ok: true }>["data"], memberId: string) {
  return {
    kind: d.kind,
    amountMinor: d.amount,
    occurredOn: d.occurredOn,
    walletId: d.walletId,
    memberId: d.memberId ?? memberId,
    toWalletId: d.toWalletId ?? null,
    categoryId: d.categoryId ?? null,
    paymentMethod: d.paymentMethod,
    note: d.note ? d.note : null,
  };
}

/** Edit one transaction (lazy loaded on first row click). Parent owns the mutations. */
export default function EditDialog({
  row,
  onClose,
  onSave,
  onDelete,
}: {
  row: TxnRow | null;
  onClose: () => void;
  onSave: (id: string, patch: EditValues) => void;
  onDelete: (row: TxnRow) => void;
}) {
  const t = useTranslations("webTransactions");
  const { prefs } = useSettings();
  const lookups = useLookups(row !== null);
  return (
    <Dialog open={row !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {row ? (
          <EditForm
            key={row.id}
            row={row}
            currency={prefs.currency}
            lookups={lookups}
            onSave={(patch) => {
              onSave(row.id, patch);
              onClose();
            }}
            onDelete={() => {
              onDelete(row);
              onClose();
            }}
            titles={{ title: t("editTitle"), description: t("editDescription") }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({
  row,
  currency,
  lookups,
  onSave,
  onDelete,
  titles,
}: {
  row: TxnRow;
  currency: string;
  lookups: ReturnType<typeof useLookups>;
  onSave: (patch: EditValues) => void;
  onDelete: () => void;
  titles: { title: string; description: string };
}) {
  const t = useTranslations("webTransactions");
  const [state, setState] = useState(() => toState(row, currency));
  const [errors, setErrors] = useState<FieldErrors>({});
  return (
    <>
      <DialogHeader>
        <DialogTitle>{titles.title}</DialogTitle>
        <DialogDescription>{titles.description}</DialogDescription>
      </DialogHeader>
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = parseForm(state, currency);
          if (!parsed.ok) return setErrors(parsed.errors);
          onSave(toPatch(parsed.data, row.memberId));
        }}
      >
        {lookups.data ? (
          <TransactionFields
            idPrefix="edit"
            state={state}
            errors={errors}
            lookups={lookups.data}
            onChange={(patch) => setState((s) => ({ ...s, ...patch }))}
          />
        ) : (
          <Skeleton className="h-48 w-full" />
        )}
        <DialogFooter className="sm:justify-between">
          <Button type="button" variant="ghost" className="text-danger" onClick={onDelete}>
            {t("delete")}
          </Button>
          <Button type="submit" disabled={!lookups.data}>
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
