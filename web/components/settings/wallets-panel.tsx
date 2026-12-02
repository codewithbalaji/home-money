"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { saveWalletAction, setWalletArchivedAction } from "@/app/(app)/settings/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettings } from "@/lib/settings";
import { Field, FormError, NativeSelect, SectionCard } from "./form-bits";
import { BalanceCheckDialogLazy as BalanceCheckDialog } from "./lazy";
import { type CheckView, RecentChecks } from "./recent-checks";
import { useAction } from "./use-action";

type Kind = "cash" | "bank" | "card" | "other";
const KINDS: Kind[] = ["cash", "bank", "card", "other"];

export interface WalletView {
  id: string;
  name: string;
  kind: Kind;
  shared: boolean;
  isArchived: boolean;
  /** Decimal string for the edit form. */
  opening: string;
  balanceMinor: bigint;
  canEdit: boolean;
}

function WalletForm({
  initial,
  isAdmin,
  onDone,
  submitLabel,
}: {
  initial: { id?: string; name: string; kind: Kind; opening: string; shared: boolean };
  isAdmin: boolean;
  onDone: () => void;
  submitLabel: string;
}) {
  const t = useTranslations("webSettings");
  const [name, setName] = useState(initial.name);
  const [kind, setKind] = useState<Kind>(initial.kind);
  const [opening, setOpening] = useState(initial.opening);
  const [shared, setShared] = useState(initial.shared);
  const { run, pending, fieldErrors, error } = useAction();
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => saveWalletAction({ id: initial.id, name, kind, openingBalance: opening, shared }),
          {
            success: initial.id ? t("wallets.updated") : t("wallets.added"),
            onOk: onDone,
          },
        );
      }}
    >
      <FormError message={error} />
      <Field label={t("wallets.name")} error={fieldErrors.name}>
        {(a) => (
          <Input
            id={a.id}
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Field label={t("wallets.kind")} error={fieldErrors.kind}>
        {(a) => (
          <NativeSelect
            id={a.id}
            value={kind}
            onChange={(v) => setKind(v as Kind)}
            options={KINDS.map((k) => ({ value: k, label: t(`wallets.kinds.${k}`) }))}
          />
        )}
      </Field>
      <Field
        label={t("wallets.opening")}
        hint={t("wallets.openingHint")}
        error={fieldErrors.openingBalance}
      >
        {(a) => (
          <Input
            id={a.id}
            inputMode="decimal"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      {!initial.id && isAdmin ? (
        <Field label={t("wallets.owner")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={shared ? "shared" : "me"}
              onChange={(v) => setShared(v === "shared")}
              options={[
                { value: "me", label: t("wallets.ownerMe") },
                { value: "shared", label: t("wallets.ownerShared") },
              ]}
            />
          )}
        </Field>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        {initial.id ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function WalletsPanel({
  wallets,
  isAdmin,
  checks,
}: {
  wallets: WalletView[];
  isAdmin: boolean;
  checks: CheckView[];
}) {
  const t = useTranslations("webSettings");
  const { money } = useSettings();
  const [editing, setEditing] = useState<string | null>(null);
  const act = useAction();
  const active = wallets.filter((w) => !w.isArchived);
  const archived = wallets.filter((w) => w.isArchived);

  const row = (w: WalletView) => (
    <li key={w.id} className="flex flex-col gap-3 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{w.name}</span>
          <span className="flex flex-wrap gap-1.5 pt-0.5">
            <Badge>{t(`wallets.kinds.${w.kind}`)}</Badge>
            {w.shared ? <Badge>{t("wallets.shared")}</Badge> : null}
            {w.isArchived ? <Badge>{t("wallets.archived")}</Badge> : null}
          </span>
        </div>
        <div className="text-right">
          <p className="text-caption text-muted-foreground">{t("wallets.balance")}</p>
          <p className="font-semibold tabular-nums">{money(w.balanceMinor)}</p>
        </div>
        {w.canEdit ? (
          <div className="flex flex-wrap gap-2">
            {w.isArchived ? null : <BalanceCheckDialog walletId={w.id} walletName={w.name} />}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditing(editing === w.id ? null : w.id)}
              aria-expanded={editing === w.id}
            >
              {t("edit")}
              <span className="sr-only"> {w.name}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                act.run(() => setWalletArchivedAction(w.id, !w.isArchived), {
                  success: w.isArchived ? t("wallets.restoredDone") : t("wallets.archivedDone"),
                  toastError: true,
                })
              }
            >
              {w.isArchived ? t("wallets.unarchive") : t("wallets.archive")}
              <span className="sr-only"> {w.name}</span>
            </Button>
          </div>
        ) : null}
      </div>
      {editing === w.id ? (
        <WalletForm
          initial={{ id: w.id, name: w.name, kind: w.kind, opening: w.opening, shared: w.shared }}
          isAdmin={isAdmin}
          submitLabel={t("save")}
          onDone={() => setEditing(null)}
        />
      ) : null}
    </li>
  );

  return (
    <>
      <SectionCard title={t("wallets.title")}>
        {active.length === 0 ? (
          <p className="text-base text-text-muted">{t("wallets.empty")}</p>
        ) : (
          <ul aria-label={t("wallets.listLabel")} className="flex flex-col divide-y divide-border">
            {active.map(row)}
          </ul>
        )}
        {archived.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border border-t border-border">
            {archived.map(row)}
          </ul>
        ) : null}
      </SectionCard>
      <SectionCard title={t("balanceCheck.recent")} description={t("balanceCheck.recentHint")}>
        <RecentChecks checks={checks} />
      </SectionCard>
      <SectionCard title={t("wallets.addTitle")}>
        <WalletForm
          key={wallets.length}
          initial={{ name: "", kind: "bank", opening: "0", shared: false }}
          isAdmin={isAdmin}
          submitLabel={t("wallets.add")}
          onDone={() => {}}
        />
      </SectionCard>
    </>
  );
}
