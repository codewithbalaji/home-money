"use client";

import type { DebtProgress } from "@home-money/backend/api";
import { Pencil, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";

// Each dialog loads on first click.
const LoanFormDialog = dynamic(() => import("./loan-form-dialog"), { ssr: false });
const PaymentDialog = dynamic(() => import("./payment-dialog"), { ssr: false });

type Assets = { id: string; name: string }[];

export function AddLoanButton({ assets, today }: { assets: Assets; today: string }) {
  const t = useTranslations("webLoans");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" strokeWidth={1.75} />
        {t("add")}
      </Button>
      {open ? (
        <LoanFormDialog loan={null} assets={assets} today={today} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

export function EditLoanButton({
  loan,
  assets,
  today,
  variant = "icon",
}: {
  loan: DebtProgress;
  assets: Assets;
  today: string;
  variant?: "icon" | "text";
}) {
  const t = useTranslations("webLoans");
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === "icon" ? (
        <Button
          size="icon"
          variant="ghost"
          aria-label={t("editAria", { name: loan.name })}
          onClick={() => setOpen(true)}
        >
          <Pencil aria-hidden="true" strokeWidth={1.75} />
        </Button>
      ) : (
        <Button variant="outline" onClick={() => setOpen(true)}>
          <Pencil aria-hidden="true" strokeWidth={1.75} />
          {t("edit")}
        </Button>
      )}
      {open ? (
        <LoanFormDialog loan={loan} assets={assets} today={today} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

export function RecordPaymentButton({
  loan,
  wallets,
  today,
  defaultWalletId,
}: {
  loan: DebtProgress;
  wallets: Assets;
  today: string;
  defaultWalletId: string;
}) {
  const t = useTranslations("webLoans");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{t("recordPayment")}</Button>
      {open ? (
        <PaymentDialog
          loan={loan}
          wallets={wallets}
          today={today}
          defaultWalletId={defaultWalletId}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
