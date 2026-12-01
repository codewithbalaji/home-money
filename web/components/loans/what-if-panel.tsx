"use client";

import type { IsoDate } from "@home-money/backend/dates";
import { toMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Field } from "@/components/bills/form-field";
import { Input } from "@/components/ui/input";
import { monthLabel } from "@/lib/format";
import { useSettings } from "@/lib/settings";
import { whatIf } from "./what-if";

export interface WhatIfPanelProps {
  outstandingMinor: bigint;
  rateBps: number | null;
  emiMinor: bigint | null;
  today: IsoDate;
}

/** "What if I add X a month?" Pure client maths from the loan's balance, rate and EMI. */
export function WhatIfPanel({ outstandingMinor, rateBps, emiMinor, today }: WhatIfPanelProps) {
  const t = useTranslations("webLoans.whatIf");
  const { prefs, money } = useSettings();
  const id = useId();
  const [text, setText] = useState("");
  let extra = 0n;
  let invalid = false;
  if (text.trim()) {
    try {
      extra = toMinor(text.trim(), prefs.currency);
    } catch {
      invalid = true;
    }
  }
  const r = whatIf({ outstandingMinor, rateBps, emiMinor, extraMinor: extra, today });
  const hasExtra = extra > 0n && !invalid;

  return (
    <div className="flex flex-col gap-4">
      <Field
        id={id}
        label={t("extra")}
        hint={t("extraHint")}
        error={invalid ? "validation.amount.invalid" : undefined}
      >
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          placeholder="0"
          aria-invalid={invalid || undefined}
          onChange={(e) => setText(e.target.value)}
          className="max-w-48"
        />
      </Field>
      <div aria-live="polite" className="flex flex-col gap-3">
        {r.base ? (
          <p className="text-small text-text-muted">
            {t("baseline", {
              date: monthLabel(r.base.payoffOn ?? today),
              interest: money(r.base.totalInterest),
            })}
          </p>
        ) : (
          <p className="text-small text-text-muted">{emiMinor ? t("neverPaysOff") : t("noEmi")}</p>
        )}
        {hasExtra && r.withExtra ? (
          <>
            <p data-testid="whatif-sentence" className="text-section font-semibold">
              {t("sentence", {
                date: monthLabel(r.withExtra.payoffOn ?? today),
                amount: money(extra),
              })}
            </p>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-small text-text-muted">{t("newPayoff")}</dt>
                <dd className="font-semibold">{monthLabel(r.withExtra.payoffOn ?? today)}</dd>
              </div>
              <div>
                <dt className="text-small text-text-muted">{t("monthsSaved")}</dt>
                <dd className="font-semibold">
                  {r.monthsSaved === null ? "-" : t("months", { count: r.monthsSaved })}
                </dd>
              </div>
              <div>
                <dt className="text-small text-text-muted">{t("interestSaved")}</dt>
                <dd className="font-semibold tabular-nums">
                  {r.interestSavedMinor === null ? "-" : money(r.interestSavedMinor)}
                </dd>
              </div>
            </dl>
          </>
        ) : null}
        {hasExtra && !r.withExtra ? (
          <p role="status" className="text-small text-danger">
            {t("stillNever")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
