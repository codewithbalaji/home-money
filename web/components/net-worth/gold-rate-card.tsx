"use client";

import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { updateGoldRateAction } from "@/app/(app)/net-worth/actions";
import { Field, FormError, SectionCard } from "@/components/settings/form-bits";
import { useAction } from "@/components/settings/use-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettings } from "@/lib/settings";

export function GoldRateCard({
  isAdmin,
  rate22Minor,
  rate24Minor,
  updatedDaysAgo,
}: {
  isAdmin: boolean;
  rate22Minor: bigint | null;
  rate24Minor: bigint | null;
  updatedDaysAgo: number | null;
}) {
  const t = useTranslations("webNetWorth.gold");
  const { money, prefs } = useSettings();
  const [r22, setR22] = useState(rate22Minor ? fromMinor(rate22Minor, prefs.currency) : "");
  const [r24, setR24] = useState(rate24Minor ? fromMinor(rate24Minor, prefs.currency) : "");
  const { run, pending, fieldErrors, error } = useAction();
  const rate = (v: bigint | null) =>
    v === null ? t("notSet") : t("perGram", { amount: money(v) });
  return (
    <SectionCard title={t("title")} description={t("description")}>
      <dl className="grid grid-cols-2 gap-4 sm:max-w-md">
        <div>
          <dt className="text-small text-muted-foreground">{t("rate22")}</dt>
          <dd className="font-semibold tabular-nums">{rate(rate22Minor)}</dd>
        </div>
        <div>
          <dt className="text-small text-muted-foreground">{t("rate24")}</dt>
          <dd className="font-semibold tabular-nums">{rate(rate24Minor)}</dd>
        </div>
      </dl>
      <p className="text-small text-muted-foreground">
        {updatedDaysAgo === null
          ? t("neverUpdated")
          : updatedDaysAgo === 0
            ? t("updatedToday")
            : t("updatedDaysAgo", { days: updatedDaysAgo })}
      </p>
      {isAdmin ? (
        <form
          noValidate
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => updateGoldRateAction({ rate22: r22, rate24: r24 }), {
              success: t("updated"),
            });
          }}
        >
          <FormError message={error} />
          <Field label={t("new22")} error={fieldErrors.rate22} className="sm:w-48">
            {(a) => (
              <Input
                id={a.id}
                inputMode="decimal"
                value={r22}
                onChange={(e) => setR22(e.target.value)}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
          <Field label={t("new24")} error={fieldErrors.rate24} className="sm:w-48">
            {(a) => (
              <Input
                id={a.id}
                inputMode="decimal"
                value={r24}
                onChange={(e) => setR24(e.target.value)}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
          <Button type="submit" disabled={pending}>
            {t("update")}
          </Button>
        </form>
      ) : (
        <p className="text-small text-muted-foreground">{t("adminOnly")}</p>
      )}
    </SectionCard>
  );
}
