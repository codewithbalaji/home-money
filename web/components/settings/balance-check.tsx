"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  adjustBalanceCheckAction,
  type BalanceCheckOutcome,
  recordBalanceCheckAction,
} from "@/app/(app)/settings/balance-actions";
import { AmountText } from "@/components/amount-text";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "./form-bits";
import { useAction } from "./use-action";

/** "Check balance" for one wallet: type what the wallet really holds, see the gap, optionally book it. */
export function BalanceCheckDialog({
  walletId,
  walletName,
}: {
  walletId: string;
  walletName: string;
}) {
  const t = useTranslations("webSettings.balanceCheck");
  const [open, setOpen] = useState(false);
  const [actual, setActual] = useState("");
  const [outcome, setOutcome] = useState<BalanceCheckOutcome | null>(null);
  const [booked, setBooked] = useState(false);
  const check = useAction();
  const adjust = useAction();

  const reset = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setActual("");
      setOutcome(null);
      setBooked(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          {t("open")}
          <span className="sr-only"> {walletName}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title", { name: walletName })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {outcome === null ? (
          <form
            noValidate
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              check.run(() => recordBalanceCheckAction({ walletId, actual }), {
                onOk: (r) => setOutcome(r),
              });
            }}
          >
            <FormError message={check.error} />
            <Field label={t("actual")} hint={t("actualHint")} error={check.fieldErrors.actual}>
              {(a) => (
                <Input
                  id={a.id}
                  inputMode="decimal"
                  value={actual}
                  onChange={(e) => setActual(e.target.value)}
                  aria-invalid={a.invalid || undefined}
                  aria-describedby={a.describedBy}
                  autoFocus
                />
              )}
            </Field>
            <Button type="submit" disabled={check.pending}>
              {t("check")}
            </Button>
          </form>
        ) : (
          <div className="flex flex-col gap-4" aria-live="polite">
            <dl className="grid grid-cols-3 gap-3 text-small">
              <div>
                <dt className="text-muted-foreground">{t("expected")}</dt>
                <dd>
                  <AmountText minor={outcome.expectedMinor} size="md" />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("actualResult")}</dt>
                <dd>
                  <AmountText minor={outcome.actualMinor} size="md" />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("gap")}</dt>
                <dd>
                  <AmountText
                    minor={outcome.gapMinor < 0n ? -outcome.gapMinor : outcome.gapMinor}
                    size="md"
                  />
                </dd>
              </div>
            </dl>
            <p className="text-base">
              {outcome.gapMinor === 0n
                ? t("matched")
                : outcome.gapMinor > 0n
                  ? booked
                    ? t("booked")
                    : t("missing")
                  : t("extra")}
            </p>
            <FormError message={adjust.error} />
            <div className="flex flex-wrap gap-2">
              {outcome.gapMinor > 0n && !booked ? (
                <Button
                  type="button"
                  disabled={adjust.pending}
                  onClick={() =>
                    adjust.run(() => adjustBalanceCheckAction(outcome.checkId), {
                      success: t("bookedToast"),
                      onOk: () => setBooked(true),
                    })
                  }
                >
                  {t("book")}
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={() => reset(false)}>
                {outcome.gapMinor > 0n && !booked ? t("leave") : t("done")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
