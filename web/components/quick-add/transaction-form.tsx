"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Lookups } from "@/lib/lookups";
import {
  type FieldErrors,
  type FormState,
  orderCategories,
  PAYMENT_METHODS,
} from "@/lib/quick-add";
import { cn } from "@/lib/utils";

function Field({
  id,
  label,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Controlled transaction fields shared by Quick Add and the Transactions edit dialog. */
export function TransactionFields({
  idPrefix,
  state,
  onChange,
  errors,
  lookups,
  autoFocusAmount,
}: {
  idPrefix: string;
  state: FormState;
  onChange: (patch: Partial<FormState>) => void;
  errors: FieldErrors;
  lookups: Lookups;
  autoFocusAmount?: boolean;
}) {
  const t = useTranslations("webQuickAdd");
  const tv = useTranslations("validation");
  const err = (k: keyof FormState) => {
    const m = errors[k];
    if (!m) return undefined;
    const key = m.startsWith("validation.") ? m.slice("validation.".length) : "id.invalid";
    return tv(key as Parameters<typeof tv>[0]);
  };
  const isTransfer = state.kind === "transfer";
  const categories = orderCategories(
    lookups.categories,
    lookups.usage,
    state.kind === "income" ? "income" : "expense",
  );
  const wallets = lookups.wallets;
  const id = (n: string) => `${idPrefix}-${n}`;
  const invalid = (k: keyof FormState) => (errors[k] ? true : undefined);

  return (
    <div className="flex flex-col gap-4">
      <Field id={id("amount")} label={t("amount")} error={err("amount")}>
        <Input
          id={id("amount")}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocusAmount}
          placeholder={t("amountPlaceholder")}
          className="h-12 text-stat font-semibold tabular-nums"
          value={state.amount}
          aria-invalid={invalid("amount")}
          aria-describedby={errors.amount ? id("amount-error") : undefined}
          onChange={(e) => onChange({ amount: e.target.value })}
        />
      </Field>

      <Tabs
        value={state.kind}
        onValueChange={(v) =>
          onChange({ kind: v as FormState["kind"], categoryId: "", toWalletId: "" })
        }
      >
        <TabsList aria-label={t("kindLabel")}>
          <TabsTrigger value="expense">{t("expense")}</TabsTrigger>
          <TabsTrigger value="income">{t("income")}</TabsTrigger>
          <TabsTrigger value="transfer">{t("transfer")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {isTransfer ? null : (
        <Field id={id("category")} label={t("category")} error={err("categoryId")}>
          <NativeSelect
            id={id("category")}
            value={state.categoryId}
            aria-invalid={invalid("categoryId")}
            onChange={(e) => onChange({ categoryId: e.target.value })}
          >
            <option value="">{t("categoryPlaceholder")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}

      <div className={cn("grid gap-4", isTransfer ? "sm:grid-cols-2" : "")}>
        <Field
          id={id("wallet")}
          label={isTransfer ? t("fromWallet") : t("wallet")}
          error={err("walletId")}
        >
          <NativeSelect
            id={id("wallet")}
            value={state.walletId}
            aria-invalid={invalid("walletId")}
            onChange={(e) => onChange({ walletId: e.target.value })}
          >
            <option value="">{t("walletPlaceholder")}</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {isTransfer ? (
          <Field id={id("to-wallet")} label={t("toWallet")} error={err("toWalletId")}>
            <NativeSelect
              id={id("to-wallet")}
              value={state.toWalletId}
              aria-invalid={invalid("toWalletId")}
              onChange={(e) => onChange({ toWalletId: e.target.value })}
            >
              <option value="">{t("walletPlaceholder")}</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={id("date")} label={t("date")} error={err("occurredOn")}>
          <Input
            id={id("date")}
            type="date"
            value={state.occurredOn}
            aria-invalid={invalid("occurredOn")}
            onChange={(e) => onChange({ occurredOn: e.target.value })}
          />
        </Field>
        <Field id={id("member")} label={t("member")} error={err("memberId")}>
          <NativeSelect
            id={id("member")}
            value={state.memberId}
            onChange={(e) => onChange({ memberId: e.target.value })}
          >
            {lookups.members
              .filter((m) => m.isActive || m.id === state.memberId)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName}
                </option>
              ))}
          </NativeSelect>
        </Field>
      </div>

      {isTransfer ? null : (
        <Field id={id("method")} label={t("paymentMethod")} error={err("paymentMethod")}>
          <NativeSelect
            id={id("method")}
            value={state.paymentMethod}
            onChange={(e) =>
              onChange({ paymentMethod: e.target.value as FormState["paymentMethod"] })
            }
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`method.${m}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}

      <Field id={id("note")} label={t("note")} error={err("note")}>
        <Input
          id={id("note")}
          placeholder={t("notePlaceholder")}
          maxLength={200}
          value={state.note}
          aria-invalid={invalid("note")}
          onChange={(e) => onChange({ note: e.target.value })}
        />
      </Field>
    </div>
  );
}
