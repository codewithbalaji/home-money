"use client";

import type { GoldUnit } from "@home-money/backend/finance";
import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { deleteAssetAction, saveAssetAction } from "@/app/(app)/net-worth/actions";
import { AmountText } from "@/components/amount-text";
import { goldQuantity } from "@/components/net-worth/gold";
import { DateText } from "@/components/overview/date-text";
import { Field, FormError, NativeSelect, SectionCard } from "@/components/settings/form-bits";
import { useAction } from "@/components/settings/use-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettings } from "@/lib/settings";

const KINDS = ["property", "gold", "savings", "investment", "vehicle", "other"] as const;
const STATUSES = ["held", "pledged", "sold"] as const;

export interface AssetView {
  id: string;
  kind: (typeof KINDS)[number];
  name: string;
  valueMinor: bigint;
  goldGrams: string | null;
  goldPurity: 22 | 24 | null;
  status: (typeof STATUSES)[number];
  valuedOn: string;
}

function AssetForm({
  asset,
  goldUnit,
  hasGoldRate,
  onDone,
}: {
  asset?: AssetView;
  goldUnit: GoldUnit;
  hasGoldRate: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("webNetWorth");
  const { prefs } = useSettings();
  const [kind, setKind] = useState<string>(asset?.kind ?? "property");
  const [name, setName] = useState(asset?.name ?? "");
  const [value, setValue] = useState(
    asset && asset.kind !== "gold" ? fromMinor(asset.valueMinor, prefs.currency) : "",
  );
  const [goldQty, setGoldQty] = useState(
    asset?.goldGrams ? goldQuantity(asset.goldGrams, goldUnit) : "",
  );
  const [purity, setPurity] = useState(String(asset?.goldPurity ?? 22));
  const [status, setStatus] = useState<string>(asset?.status ?? "held");
  const { run, pending, fieldErrors, error } = useAction();
  const gold = kind === "gold";
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveAssetAction({
              id: asset?.id,
              kind,
              name,
              value,
              goldQty,
              goldPurity: purity,
              status,
            }),
          {
            success: asset ? t("asset.updated") : t("asset.added"),
            onOk: () => {
              if (!asset) {
                setName("");
                setValue("");
                setGoldQty("");
              }
              onDone();
            },
          },
        );
      }}
    >
      <FormError message={error} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={t("asset.kind")} error={fieldErrors.kind}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={kind}
              onChange={setKind}
              options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
            />
          )}
        </Field>
        <Field label={t("asset.name")} error={fieldErrors.name}>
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
        {gold ? (
          <>
            <Field
              label={t("asset.goldQty", { unit: t(`units.${goldUnit}`) })}
              hint={hasGoldRate ? t("asset.goldAuto") : t("asset.goldNoRate")}
              error={fieldErrors.goldQty}
            >
              {(a) => (
                <Input
                  id={a.id}
                  inputMode="decimal"
                  value={goldQty}
                  onChange={(e) => setGoldQty(e.target.value)}
                  aria-invalid={a.invalid || undefined}
                  aria-describedby={a.describedBy}
                />
              )}
            </Field>
            <Field label={t("asset.purity")} error={fieldErrors.goldPurity}>
              {(a) => (
                <NativeSelect
                  id={a.id}
                  value={purity}
                  onChange={setPurity}
                  options={[
                    { value: "22", label: t("asset.k22") },
                    { value: "24", label: t("asset.k24") },
                  ]}
                />
              )}
            </Field>
          </>
        ) : (
          <Field label={t("asset.value")} error={fieldErrors.value}>
            {(a) => (
              <Input
                id={a.id}
                inputMode="decimal"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
        )}
        <Field label={t("asset.status")} error={fieldErrors.status}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={status}
              onChange={setStatus}
              options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))}
            />
          )}
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {asset ? t("save") : t("asset.add")}
        </Button>
        {asset ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function AssetsPanel({
  assets,
  goldUnit,
  hasGoldRate,
}: {
  assets: AssetView[];
  goldUnit: GoldUnit;
  hasGoldRate: boolean;
}) {
  const t = useTranslations("webNetWorth");
  const [editing, setEditing] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const act = useAction();
  return (
    <>
      <SectionCard title={t("assetsTitle")}>
        {assets.length === 0 ? (
          <p className="text-base text-text-muted">{t("assetsEmpty")}</p>
        ) : (
          <ul aria-label={t("assetsTitle")} className="flex flex-col divide-y divide-border">
            {assets.map((a) => (
              <li key={a.id} className="flex flex-col gap-3 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate font-medium">{a.name}</span>
                    <span className="flex flex-wrap items-center gap-1.5 text-small text-text-muted">
                      <Badge>{t(`kinds.${a.kind}`)}</Badge>
                      {a.status !== "held" ? <Badge>{t(`status.${a.status}`)}</Badge> : null}
                      {a.kind === "gold" && a.goldGrams && a.goldPurity ? (
                        <span>
                          {t("asset.goldHolding", {
                            qty: goldQuantity(a.goldGrams, goldUnit),
                            unit: t(`units.${goldUnit}`),
                            purity: a.goldPurity,
                          })}
                        </span>
                      ) : null}
                      <span>
                        {t("asset.valuedOn")} <DateText iso={a.valuedOn} />
                      </span>
                    </span>
                  </div>
                  <AmountText minor={a.valueMinor} size="lg" />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-expanded={editing === a.id}
                      onClick={() => setEditing(editing === a.id ? null : a.id)}
                    >
                      {t("edit")}
                      <span className="sr-only"> {a.name}</span>
                    </Button>
                    {confirming === a.id ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={act.pending}
                        onClick={() =>
                          act.run(() => deleteAssetAction(a.id), {
                            success: t("asset.deleted"),
                            toastError: true,
                            onOk: () => setConfirming(null),
                          })
                        }
                      >
                        {t("asset.confirmDelete")}
                        <span className="sr-only"> {a.name}</span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirming(a.id)}
                      >
                        {t("asset.delete")}
                        <span className="sr-only"> {a.name}</span>
                      </Button>
                    )}
                  </div>
                </div>
                {editing === a.id ? (
                  <AssetForm
                    asset={a}
                    goldUnit={goldUnit}
                    hasGoldRate={hasGoldRate}
                    onDone={() => setEditing(null)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <SectionCard title={t("asset.addTitle")}>
        <AssetForm goldUnit={goldUnit} hasGoldRate={hasGoldRate} onDone={() => {}} />
      </SectionCard>
    </>
  );
}
