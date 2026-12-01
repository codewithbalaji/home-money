"use client";

import type { DebtProgress } from "@home-money/backend/api";
import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { type DebtFormData, saveDebtAction } from "@/app/(app)/loans/actions";
import { Field, useActionError } from "@/components/bills/form-field";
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

export const DEBT_KINDS = [
  "home_loan",
  "gold_loan",
  "personal_loan",
  "emi",
  "friend",
  "other",
] as const;

export interface LoanFormProps {
  /** null = add a new loan. */
  loan: DebtProgress | null;
  assets: { id: string; name: string }[];
  today: string;
  onClose: () => void;
}

function initial(loan: DebtProgress | null, currency: string, today: string): DebtFormData {
  if (!loan) {
    return {
      kind: "home_loan",
      name: "",
      lender: "",
      principal: "",
      outstanding: "",
      ratePercent: "",
      emi: "",
      tenureMonths: "",
      startOn: today,
      dueOn: "",
      auctionOn: "",
      pledgedAssetId: "",
      status: "active",
    };
  }
  return {
    kind: loan.kind,
    name: loan.name,
    lender: loan.lender ?? "",
    principal: fromMinor(loan.principalMinor, currency),
    outstanding: fromMinor(loan.outstandingMinor, currency),
    ratePercent: loan.interestRateBps === null ? "" : String(loan.interestRateBps / 100),
    emi: loan.emiMinor === null ? "" : fromMinor(loan.emiMinor, currency),
    tenureMonths: loan.tenureMonths === null ? "" : String(loan.tenureMonths),
    startOn: loan.startOn,
    dueOn: loan.dueOn ?? "",
    auctionOn: loan.auctionOn ?? "",
    pledgedAssetId: loan.pledgedAssetId ?? "",
    status: loan.status,
  };
}

/** Add or edit a debt (home loan, gold loan, EMI, friend loan...). */
export default function LoanFormDialog({ loan, assets, today, onClose }: LoanFormProps) {
  const t = useTranslations("webLoans.form");
  const tk = useTranslations("webLoans.kinds");
  const errText = useActionError();
  const { prefs } = useSettings();
  const [f, setF] = useState(() => initial(loan, prefs.currency, today));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<DebtFormData>) => setF((s) => ({ ...s, ...patch }));
  const bad = (k: string) => (errors[k] ? true : undefined);
  const isGold = f.kind === "gold_loan";

  function save(next: DebtFormData, message: string) {
    setErrors({});
    setFormError(null);
    start(async () => {
      const r = await saveDebtAction(loan?.debtId ?? null, next);
      if (r.ok) {
        toast.success(message);
        onClose();
      } else if (r.fields) setErrors(r.fields);
      else setFormError(errText(r.code));
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{loan ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save(f, loan ? t("saved") : t("added"));
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field id="loan-kind" label={t("kind")} error={errors.kind}>
              <NativeSelect
                id="loan-kind"
                value={f.kind}
                onChange={(e) => set({ kind: e.target.value as DebtFormData["kind"] })}
              >
                {DEBT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {tk(k)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="loan-name" label={t("name")} error={errors.name}>
              <Input
                id="loan-name"
                value={f.name}
                maxLength={80}
                aria-invalid={bad("name")}
                onChange={(e) => set({ name: e.target.value })}
              />
            </Field>
          </div>
          <Field id="loan-lender" label={t("lender")} error={errors.lender}>
            <Input
              id="loan-lender"
              value={f.lender}
              maxLength={80}
              onChange={(e) => set({ lender: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="loan-principal" label={t("principal")} error={errors.principal}>
              <Input
                id="loan-principal"
                inputMode="decimal"
                autoComplete="off"
                value={f.principal}
                aria-invalid={bad("principal")}
                onChange={(e) => set({ principal: e.target.value })}
              />
            </Field>
            {loan ? (
              <Field
                id="loan-outstanding"
                label={t("outstanding")}
                error={errors.outstanding}
                hint={t("outstandingHint")}
              >
                <Input
                  id="loan-outstanding"
                  inputMode="decimal"
                  autoComplete="off"
                  value={f.outstanding}
                  aria-invalid={bad("outstanding")}
                  onChange={(e) => set({ outstanding: e.target.value })}
                />
              </Field>
            ) : (
              <Field
                id="loan-outstanding"
                label={t("outstandingOpt")}
                error={errors.outstanding}
                hint={t("outstandingNewHint")}
              >
                <Input
                  id="loan-outstanding"
                  inputMode="decimal"
                  autoComplete="off"
                  value={f.outstanding}
                  aria-invalid={bad("outstanding")}
                  onChange={(e) => set({ outstanding: e.target.value })}
                />
              </Field>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field id="loan-rate" label={t("rate")} error={errors.interestRateBps}>
              <Input
                id="loan-rate"
                inputMode="decimal"
                autoComplete="off"
                value={f.ratePercent}
                aria-invalid={bad("interestRateBps")}
                onChange={(e) => set({ ratePercent: e.target.value })}
              />
            </Field>
            <Field id="loan-emi" label={t("emi")} error={errors.emi}>
              <Input
                id="loan-emi"
                inputMode="decimal"
                autoComplete="off"
                value={f.emi}
                aria-invalid={bad("emi")}
                onChange={(e) => set({ emi: e.target.value })}
              />
            </Field>
            <Field id="loan-tenure" label={t("tenure")} error={errors.tenureMonths}>
              <Input
                id="loan-tenure"
                inputMode="numeric"
                autoComplete="off"
                value={f.tenureMonths}
                aria-invalid={bad("tenureMonths")}
                onChange={(e) => set({ tenureMonths: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field id="loan-start" label={t("startOn")} error={errors.startOn}>
              <Input
                id="loan-start"
                type="date"
                value={f.startOn}
                aria-invalid={bad("startOn")}
                onChange={(e) => set({ startOn: e.target.value })}
              />
            </Field>
            <Field id="loan-due" label={t("dueOn")} error={errors.dueOn}>
              <Input
                id="loan-due"
                type="date"
                value={f.dueOn}
                onChange={(e) => set({ dueOn: e.target.value })}
              />
            </Field>
          </div>
          {isGold ? (
            <div className="grid grid-cols-2 gap-3">
              <Field id="loan-auction" label={t("auctionOn")} error={errors.auctionOn}>
                <Input
                  id="loan-auction"
                  type="date"
                  value={f.auctionOn}
                  onChange={(e) => set({ auctionOn: e.target.value })}
                />
              </Field>
              <Field id="loan-asset" label={t("pledged")} error={errors.pledgedAssetId}>
                <NativeSelect
                  id="loan-asset"
                  value={f.pledgedAssetId}
                  onChange={(e) => set({ pledgedAssetId: e.target.value })}
                >
                  <option value="">{t("noAsset")}</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          ) : null}
          {formError ? (
            <p role="alert" className="text-small text-danger">
              {formError}
            </p>
          ) : null}
          <DialogFooter className="flex-wrap gap-2 sm:justify-between">
            {loan ? (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  save(
                    { ...f, status: loan.status === "active" ? "closed" : "active" },
                    loan.status === "active" ? t("closed") : t("reopened"),
                  )
                }
              >
                {loan.status === "active" ? t("markClosed") : t("reopen")}
              </Button>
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
