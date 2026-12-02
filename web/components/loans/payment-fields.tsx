"use client";

import { useTranslations } from "next-intl";

import { Field } from "@/components/bills/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { type SplitContext, type SplitState, setAmount, setInterest, setPrincipal } from "./split";

export interface PaymentValues extends SplitState {
  walletId: string;
  occurredOn: string;
  note: string;
}

/**
 * Amount, principal/interest split, wallet, date and note, shared by "Mark paid" (debt-linked bills)
 * and "Record payment". Editing one half of the split updates the other so they always add up.
 */
export function PaymentFields({
  idPrefix,
  values,
  onChange,
  ctx,
  wallets,
  errors,
  showSplit,
  amountHint,
}: {
  idPrefix: string;
  values: PaymentValues;
  onChange: (next: PaymentValues) => void;
  ctx: SplitContext;
  wallets: { id: string; name: string }[];
  errors: Record<string, string>;
  showSplit: boolean;
  amountHint?: string;
}) {
  const t = useTranslations("webLoans.payment");
  const id = (n: string) => `${idPrefix}-${n}`;
  const bad = (k: string) => (errors[k] ? true : undefined);
  return (
    <>
      <Field id={id("amount")} label={t("amount")} error={errors.amount} hint={amountHint}>
        <Input
          id={id("amount")}
          inputMode="decimal"
          autoComplete="off"
          value={values.amount}
          aria-invalid={bad("amount")}
          onChange={(e) => onChange({ ...values, ...setAmount(values, e.target.value, ctx) })}
        />
      </Field>
      {showSplit ? (
        <div className="grid grid-cols-2 gap-3">
          <Field id={id("principal")} label={t("principal")} error={errors.principal}>
            <Input
              id={id("principal")}
              inputMode="decimal"
              autoComplete="off"
              value={values.principal}
              aria-invalid={bad("principal")}
              onChange={(e) =>
                onChange({ ...values, ...setPrincipal(values, e.target.value, ctx) })
              }
            />
          </Field>
          <Field id={id("interest")} label={t("interest")} error={errors.interest}>
            <Input
              id={id("interest")}
              inputMode="decimal"
              autoComplete="off"
              value={values.interest}
              aria-invalid={bad("interest")}
              onChange={(e) => onChange({ ...values, ...setInterest(values, e.target.value, ctx) })}
            />
          </Field>
          <p className="col-span-2 -mt-1 text-small text-text-muted">{t("splitHint")}</p>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field id={id("wallet")} label={t("wallet")} error={errors.walletId}>
          <NativeSelect
            id={id("wallet")}
            value={values.walletId}
            aria-invalid={bad("walletId")}
            onChange={(e) => onChange({ ...values, walletId: e.target.value })}
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id={id("date")} label={t("date")} error={errors.occurredOn}>
          <Input
            id={id("date")}
            type="date"
            value={values.occurredOn}
            aria-invalid={bad("occurredOn")}
            onChange={(e) => onChange({ ...values, occurredOn: e.target.value })}
          />
        </Field>
      </div>
      <Field id={id("note")} label={t("note")} error={errors.note}>
        <Input
          id={id("note")}
          value={values.note}
          maxLength={200}
          onChange={(e) => onChange({ ...values, note: e.target.value })}
        />
      </Field>
    </>
  );
}
