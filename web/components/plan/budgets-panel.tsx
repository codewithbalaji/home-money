"use client";

import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { deleteBudgetAction, saveBudgetAction } from "@/app/(app)/plan/actions";
import { AmountText } from "@/components/amount-text";
import { CategoryIcon } from "@/components/category-icon";
import { ProgressBar } from "@/components/plan/progress";
import { Field, FormError, NativeSelect, SectionCard } from "@/components/settings/form-bits";
import { useAction } from "@/components/settings/use-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categoryColor } from "@/lib/category-color";
import { useSettings } from "@/lib/settings";

export interface BudgetRow {
  categoryId: string;
  categoryName: string;
  icon: string;
  groupKey: string;
  limitMinor: bigint;
  actualMinor: bigint;
  remainingMinor: bigint;
  pctUsed: number;
}

const toneFor = (pct: number) => (pct >= 100 ? "danger" : pct >= 80 ? "warning" : "outflow");

function LimitForm({
  categoryId,
  month,
  initial,
  label,
  submitLabel,
  onDone,
  categoryField,
}: {
  categoryId?: string;
  month: string;
  initial: string;
  label: string;
  submitLabel: string;
  onDone: () => void;
  categoryField?: { options: { id: string; name: string }[] };
}) {
  const t = useTranslations("webPlan");
  const [limit, setLimit] = useState(initial);
  const [cat, setCat] = useState(categoryId ?? categoryField?.options[0]?.id ?? "");
  const { run, pending, fieldErrors, error } = useAction();
  return (
    <form
      noValidate
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveBudgetAction({ categoryId: cat, month, limit }), {
          success: t("budgets.saved"),
          onOk: () => {
            setLimit("");
            onDone();
          },
        });
      }}
    >
      <FormError message={error} />
      {categoryField ? (
        <Field label={t("budgets.category")} error={fieldErrors.categoryId} className="sm:w-56">
          {(a) => (
            <NativeSelect
              id={a.id}
              value={cat}
              onChange={setCat}
              options={categoryField.options.map((c) => ({ value: c.id, label: c.name }))}
            />
          )}
        </Field>
      ) : null}
      <Field label={label} error={fieldErrors.limit} className="sm:w-48">
        {(a) => (
          <Input
            id={a.id}
            inputMode="decimal"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        {categoryId ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function BudgetsPanel({
  month,
  rows,
  categories,
}: {
  month: string;
  rows: BudgetRow[];
  categories: { id: string; name: string }[];
}) {
  const t = useTranslations("webPlan");
  const { prefs, money } = useSettings();
  const [editing, setEditing] = useState<string | null>(null);
  const act = useAction();
  const free = categories.filter((c) => !rows.some((r) => r.categoryId === c.id));

  return (
    <SectionCard title={t("budgets.title")} description={t("budgets.description")}>
      {rows.length === 0 ? (
        <p className="text-base text-text-muted">{t("budgets.empty")}</p>
      ) : (
        <ul aria-label={t("budgets.title")} className="flex flex-col divide-y divide-border">
          {rows.map((r) => {
            const over = r.remainingMinor < 0n;
            return (
              <li key={r.categoryId} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <CategoryIcon name={r.icon} color={categoryColor(r.groupKey)} />
                    <span className="truncate">{r.categoryName}</span>
                  </span>
                  <span className="flex items-center gap-1 text-base tabular-nums">
                    <AmountText minor={r.actualMinor} size="md" />
                    <span className="text-text-muted">/</span>
                    <AmountText minor={r.limitMinor} size="md" className="text-text-muted" />
                  </span>
                </div>
                <ProgressBar
                  pct={r.pctUsed}
                  tone={toneFor(r.pctUsed)}
                  label={t("budgets.barLabel", { name: r.categoryName })}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-small text-text-muted">
                    {t("budgets.usedPct", { pct: Math.round(r.pctUsed) })}
                    {" · "}
                    {over
                      ? t("budgets.over", {
                          amount: money(-r.remainingMinor),
                        })
                      : t("budgets.left", {
                          amount: money(r.remainingMinor),
                        })}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-expanded={editing === r.categoryId}
                      onClick={() => setEditing(editing === r.categoryId ? null : r.categoryId)}
                    >
                      {t("edit")}
                      <span className="sr-only"> {r.categoryName}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={act.pending}
                      onClick={() =>
                        act.run(() => deleteBudgetAction(r.categoryId, month), {
                          success: t("budgets.removed"),
                          toastError: true,
                        })
                      }
                    >
                      {t("budgets.remove")}
                      <span className="sr-only"> {r.categoryName}</span>
                    </Button>
                  </div>
                </div>
                {editing === r.categoryId ? (
                  <LimitForm
                    categoryId={r.categoryId}
                    month={month}
                    initial={fromMinor(r.limitMinor, prefs.currency)}
                    label={t("budgets.limit")}
                    submitLabel={t("save")}
                    onDone={() => setEditing(null)}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {free.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="text-base font-semibold">{t("budgets.addTitle")}</h3>
          <LimitForm
            month={month}
            initial=""
            label={t("budgets.limit")}
            submitLabel={t("budgets.set")}
            categoryField={{ options: free }}
            onDone={() => {}}
          />
        </div>
      ) : null}
    </SectionCard>
  );
}
