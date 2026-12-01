"use client";

import type { DebtProgress } from "@home-money/backend/api";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { recordPaymentAction } from "@/app/(app)/loans/actions";
import { useActionError } from "@/components/bills/form-field";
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
import { PaymentFields, type PaymentValues } from "./payment-fields";
import { initialSplit, type SplitContext, splitMismatch } from "./split";

export interface PaymentDialogProps {
  loan: DebtProgress;
  wallets: { id: string; name: string }[];
  today: string;
  defaultWalletId: string;
  onClose: () => void;
}

/** Record an EMI / part payment with its principal/interest split. */
export default function PaymentDialog({
  loan,
  wallets,
  today,
  defaultWalletId,
  onClose,
}: PaymentDialogProps) {
  const t = useTranslations("webLoans.payment");
  const errText = useActionError();
  const { prefs, money } = useSettings();
  const ctx: SplitContext = {
    currency: prefs.currency,
    outstandingMinor: loan.outstandingMinor,
    rateBps: loan.interestRateBps,
  };
  const start0 = loan.emiMinor ?? 0n;
  const [values, setValues] = useState<PaymentValues>(() => ({
    ...initialSplit(start0 > loan.outstandingMinor ? loan.outstandingMinor : start0, ctx),
    walletId: wallets.some((w) => w.id === defaultWalletId)
      ? defaultWalletId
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
    if (splitMismatch(values, prefs.currency)) {
      setErrors({ principal: "validation.debtPayment.splitMismatch" });
      return;
    }
    start(async () => {
      const r = await recordPaymentAction({
        debtId: loan.debtId,
        walletId: values.walletId,
        amount: values.amount,
        principal: values.principal,
        interest: values.interest,
        occurredOn: values.occurredOn,
        note: values.note,
      });
      if (r.ok) {
        toast.success(t("recorded"));
        onClose();
      } else if (r.fields) setErrors(r.fields);
      else setFormError(errText(r.code));
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title", { name: loan.name })}</DialogTitle>
          <DialogDescription>
            {t("description", { outstanding: money(loan.outstandingMinor) })}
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
            idPrefix="pay"
            values={values}
            onChange={setValues}
            ctx={ctx}
            wallets={wallets}
            errors={errors}
            showSplit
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
