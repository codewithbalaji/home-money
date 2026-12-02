"use client";

import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { markBillPaidAction } from "@/app/(app)/bills/actions";
import { PaymentFields, type PaymentValues } from "@/components/loans/payment-fields";
import { initialSplit, type SplitContext, splitMismatch } from "@/components/loans/split";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSettings } from "@/lib/settings";
import { useActionError } from "./form-field";
import type { BillView } from "./grouping";

export interface MarkPaidDebt {
  outstandingMinor: bigint;
  rateBps: number | null;
}

export interface MarkPaidProps {
  bill: BillView;
  wallets: { id: string; name: string }[];
  /** Set for EMI bills linked to a debt: shows the principal/interest split. */
  debt: MarkPaidDebt | null;
  today: string;
  defaultWalletId: string;
  onClose: () => void;
}

/** Mark a bill paid: amount, wallet, date, note (+ principal/interest split for loan EMIs). */
export default function MarkPaidDialog({
  bill,
  wallets,
  debt,
  today,
  defaultWalletId,
  onClose,
}: MarkPaidProps) {
  const t = useTranslations("webBills.markPaid");
  const errText = useActionError();
  const { prefs, date, money } = useSettings();
  const currency = prefs.currency;
  const ctx: SplitContext = {
    currency,
    outstandingMinor: debt?.outstandingMinor ?? 0n,
    rateBps: debt?.rateBps ?? null,
  };
  const [values, setValues] = useState<PaymentValues>(() => ({
    ...(debt
      ? initialSplit(bill.amountMinor, ctx)
      : {
          amount: fromMinor(bill.amountMinor, currency),
          principal: "",
          interest: "",
          touched: false,
        }),
    walletId: wallets.some((w) => w.id === (bill.defaultWalletId ?? defaultWalletId))
      ? (bill.defaultWalletId ?? defaultWalletId)
      : (wallets[0]?.id ?? ""),
    occurredOn: today,
    note: "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    setErrors({});
    setFormError(null);
    if (debt && splitMismatch(values, currency)) {
      setErrors({ principal: "validation.debtPayment.splitMismatch" });
      return;
    }
    start(async () => {
      const r = await markBillPaidAction({
        billId: bill.id,
        amount: values.amount,
        walletId: values.walletId,
        occurredOn: values.occurredOn,
        note: values.note,
        ...(debt ? { principal: values.principal, interest: values.interest } : {}),
      });
      if (r.ok) {
        toast.success(
          r.data.isActive
            ? t("paidNext", { date: date(r.data.nextDueOn) })
            : t("paidDone", { name: bill.name }),
        );
        onClose();
      } else if (r.fields) setErrors(r.fields);
      else setFormError(errText(r.code));
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title", { name: bill.name })}</DialogTitle>
          <DialogDescription>
            {bill.isAmountVariable
              ? t("variableHint", { amount: money(bill.amountMinor) })
              : t("description")}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <PaymentFields
            idPrefix="paid"
            values={values}
            onChange={setValues}
            ctx={ctx}
            wallets={wallets}
            errors={errors}
            showSplit={debt !== null}
          />
          {formError ? (
            <p role="alert" className="text-small text-danger">
              {formError}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? t("saving") : t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
