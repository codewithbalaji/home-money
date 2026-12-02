"use client";

import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { type BillFormData, deleteBillAction, saveBillAction } from "@/app/(app)/bills/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useSettings } from "@/lib/settings";
import { Field, useActionError } from "./form-field";
import type { BillView } from "./grouping";

const FREQUENCIES = ["monthly", "bimonthly", "quarterly", "yearly", "once"] as const;

export interface BillFormProps {
  /** null = add a new bill. */
  bill: BillView | null;
  categories: { id: string; name: string }[];
  wallets: { id: string; name: string }[];
  debts: { id: string; name: string }[];
  today: string;
  onClose: () => void;
}

function initial(bill: BillView | null, currency: string, today: string): BillFormData {
  return bill
    ? {
        name: bill.name,
        categoryId: bill.categoryId,
        amount: fromMinor(bill.amountMinor, currency),
        isAmountVariable: bill.isAmountVariable,
        frequency: bill.frequency,
        nextDueOn: bill.nextDueOn,
        defaultWalletId: bill.defaultWalletId ?? "",
        debtId: bill.debtId ?? "",
        remindDaysBefore: bill.remindDaysBefore,
        isActive: bill.isActive,
      }
    : {
        name: "",
        categoryId: "",
        amount: "",
        isAmountVariable: false,
        frequency: "monthly",
        nextDueOn: today,
        defaultWalletId: "",
        debtId: "",
        remindDaysBefore: 3,
        isActive: true,
      };
}

/** Add or edit a bill; edit also offers deactivate / delete. */
export default function BillFormDialog({
  bill,
  categories,
  wallets,
  debts,
  today,
  onClose,
}: BillFormProps) {
  const t = useTranslations("webBills.form");
  const tf = useTranslations("webBills.frequency");
  const errText = useActionError();
  const { prefs } = useSettings();
  const [f, setF] = useState(() => initial(bill, prefs.currency, today));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const set = (patch: Partial<BillFormData>) => setF((s) => ({ ...s, ...patch }));
  const bad = (k: string) => (errors[k] ? true : undefined);

  function save(next: BillFormData, doneMessage: string) {
    setErrors({});
    setFormError(null);
    start(async () => {
      const r = await saveBillAction(bill?.id ?? null, next);
      if (r.ok) {
        toast.success(doneMessage);
        onClose();
      } else if (r.fields) setErrors(r.fields);
      else setFormError(errText(r.code));
    });
  }

  function remove() {
    if (!bill) return;
    start(async () => {
      const r = await deleteBillAction(bill.id);
      if (r.ok) {
        toast.success(t("deleted", { name: bill.name }));
        onClose();
      } else setFormError(errText(r.code));
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{bill ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save(f, bill ? t("saved") : t("added"));
          }}
        >
          <Field id="bill-name" label={t("name")} error={errors.name}>
            <Input
              id="bill-name"
              value={f.name}
              maxLength={80}
              aria-invalid={bad("name")}
              onChange={(e) => set({ name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field
              id="bill-amount"
              label={f.isAmountVariable ? t("amountVariable") : t("amount")}
              error={errors.amount}
            >
              <Input
                id="bill-amount"
                inputMode="decimal"
                autoComplete="off"
                value={f.amount}
                aria-invalid={bad("amount")}
                onChange={(e) => set({ amount: e.target.value })}
              />
            </Field>
            <Field id="bill-category" label={t("category")} error={errors.categoryId}>
              <NativeSelect
                id="bill-category"
                value={f.categoryId}
                aria-invalid={bad("categoryId")}
                onChange={(e) => set({ categoryId: e.target.value })}
              >
                <option value="">{t("choose")}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-small">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={f.isAmountVariable}
              onChange={(e) => set({ isAmountVariable: e.target.checked })}
            />
            {t("variable")}
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Field id="bill-frequency" label={t("frequency")} error={errors.frequency}>
              <NativeSelect
                id="bill-frequency"
                value={f.frequency}
                onChange={(e) => set({ frequency: e.target.value as BillFormData["frequency"] })}
              >
                {FREQUENCIES.map((v) => (
                  <option key={v} value={v}>
                    {tf(v)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="bill-due" label={t("nextDue")} error={errors.nextDueOn ?? errors.dueDay}>
              <Input
                id="bill-due"
                type="date"
                value={f.nextDueOn}
                aria-invalid={bad("nextDueOn")}
                onChange={(e) => set({ nextDueOn: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field id="bill-wallet" label={t("wallet")} error={errors.defaultWalletId}>
              <NativeSelect
                id="bill-wallet"
                value={f.defaultWalletId}
                onChange={(e) => set({ defaultWalletId: e.target.value })}
              >
                <option value="">{t("noWallet")}</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="bill-debt" label={t("debt")} error={errors.debtId}>
              <NativeSelect
                id="bill-debt"
                value={f.debtId}
                onChange={(e) => set({ debtId: e.target.value })}
              >
                <option value="">{t("noDebt")}</option>
                {debts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field
            id="bill-remind"
            label={t("remind")}
            error={errors.remindDaysBefore}
            hint={t("remindHint")}
          >
            <Input
              id="bill-remind"
              type="number"
              min={0}
              max={30}
              inputMode="numeric"
              value={f.remindDaysBefore}
              aria-invalid={bad("remindDaysBefore")}
              onChange={(e) => set({ remindDaysBefore: Number(e.target.value) })}
            />
          </Field>
          {formError ? (
            <p role="alert" className="text-small text-danger">
              {formError}
            </p>
          ) : null}
          <DialogFooter className="flex-wrap gap-2 sm:justify-between">
            {bill ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    save(
                      { ...f, isActive: !bill.isActive },
                      bill.isActive
                        ? t("deactivated", { name: bill.name })
                        : t("reactivated", { name: bill.name }),
                    )
                  }
                >
                  {bill.isActive ? t("deactivate") : t("reactivate")}
                </Button>
                {confirmDelete ? (
                  <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
                    {t("confirmDelete")}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-danger"
                    onClick={() => setConfirmDelete(true)}
                  >
                    {t("delete")}
                  </Button>
                )}
              </div>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={pending}>
              {pending ? t("saving") : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
