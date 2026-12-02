"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  accountBlockerAction,
  cancelHouseholdDeletionAction,
  deleteMyAccountAction,
  requestHouseholdDeletionAction,
} from "@/app/(app)/settings/data-actions";
import { Field, FormError, SectionCard } from "@/components/settings/form-bits";
import { useAction } from "@/components/settings/use-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function HouseholdDeletion({
  isAdmin,
  householdName,
  pendingDate,
}: {
  isAdmin: boolean;
  householdName: string;
  /** Formatted purge date when a deletion is already scheduled. */
  pendingDate: string | null;
}) {
  const t = useTranslations("webP4.household");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const { run, pending, error } = useAction();
  const matches = name.trim() === householdName;

  if (!isAdmin) {
    return (
      <>
        <h3 className="text-base font-semibold">{t("title")}</h3>
        <p className="text-base text-text-muted">{t("adminOnly")}</p>
      </>
    );
  }
  if (pendingDate) {
    return (
      <>
        <h3 className="text-base font-semibold">{t("pendingTitle")}</h3>
        <p className="text-base text-text-muted">{t("pendingBody", { date: pendingDate })}</p>
        <FormError message={error} />
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => cancelHouseholdDeletionAction(), { success: t("canceled") })}
          >
            {t("cancelDeletion")}
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <h3 className="text-base font-semibold">{t("title")}</h3>
      <p className="text-base text-text-muted">{t("body")}</p>
      {open ? (
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => requestHouseholdDeletionAction({ confirmName: name }), {
              success: t("requested"),
              onOk: () => {
                setOpen(false);
                setName("");
              },
            });
          }}
        >
          <FormError message={error} />
          <Field label={t("typeName", { name: householdName })}>
            {(a) => (
              <Input
                id={a.id}
                value={name}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="destructive" disabled={!matches || pending}>
              {t("confirm")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false);
                setName("");
              }}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <div>
          <Button type="button" variant="outline" onClick={() => setOpen(true)}>
            {t("start")}
          </Button>
        </div>
      )}
    </>
  );
}

function AccountDeletion() {
  const t = useTranslations("webP4.account");
  const [step, setStep] = useState<"idle" | "blocked" | "confirm">("idle");
  const [word, setWord] = useState("");
  const check = useAction();
  const del = useAction();
  const matches = word.trim() === t("word");
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 className="text-base font-semibold">{t("title")}</h3>
      <p className="text-base text-text-muted">{t("body")}</p>
      {step === "blocked" ? (
        <div role="alert" className="rounded-md border border-danger px-3 py-2 text-small">
          <p className="font-medium text-danger">{t("blockedTitle")}</p>
          <p className="text-foreground">{t("blockedBody")}</p>
        </div>
      ) : null}
      {step === "confirm" ? (
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            del.run(() => deleteMyAccountAction({ confirm: word }), {
              onFail: () => {
                /* error shown inline */
              },
            });
          }}
        >
          <FormError message={del.error} />
          <Field label={t("typeConfirm", { word: t("word") })}>
            {(a) => (
              <Input
                id={a.id}
                value={word}
                autoComplete="off"
                onChange={(e) => setWord(e.target.value)}
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="destructive" disabled={!matches || del.pending}>
              {t("confirm")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setStep("idle");
                setWord("");
              }}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          <FormError message={check.error} />
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={check.pending}
              onClick={() =>
                check.run(() => accountBlockerAction(), {
                  onOk: (d) => setStep(d.blocker === "last_admin" ? "blocked" : "confirm"),
                })
              }
            >
              {t("start")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Delete household (admin, 7-day grace with cancel) and delete my account. */
export function DangerZone({
  isAdmin,
  householdName,
  pendingDate,
}: {
  isAdmin: boolean;
  householdName: string;
  pendingDate: string | null;
}) {
  const t = useTranslations("webData.danger");
  return (
    <SectionCard title={t("title")}>
      <div className="flex flex-col gap-3">
        <HouseholdDeletion
          isAdmin={isAdmin}
          householdName={householdName}
          pendingDate={pendingDate}
        />
      </div>
      <AccountDeletion />
    </SectionCard>
  );
}
