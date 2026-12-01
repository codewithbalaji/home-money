"use client";

import { COUNTRY_PRESETS, type CountryCode, getPreset } from "@home-money/backend/locale";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { updateHouseholdAction } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError, NativeSelect, SectionCard } from "./form-bits";
import { CurrencySelect, TimezoneInput } from "./locale-fields";
import { fromTimeInput, WEEK_START_TO_INT } from "./mappers";
import { useAction } from "./use-action";

export interface HouseholdState {
  name: string;
  countryCode: string;
  currencyCode: string;
  timezone: string;
  locale: string;
  fyStartMonth: number;
  weekStart: number;
  cycleStartDay: number;
  goldUnit: "gram" | "sovereign" | "tola";
  goldRate22k: string;
  goldRate24k: string;
  visibility: "everyone" | "admins" | "self";
  noteAbove: string;
  reminderTime: string;
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const monthName = (m: number) =>
  new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, m - 1, 1)),
  );

export function HouseholdForm({
  initial,
  currencyLocked,
  canEdit,
}: {
  initial: HouseholdState;
  currencyLocked: boolean;
  canEdit: boolean;
}) {
  const t = useTranslations("webSettings");
  const [s, setS] = useState(initial);
  const { run, pending, fieldErrors, error } = useAction();
  const patch = (c: Partial<HouseholdState>) => setS((v) => ({ ...v, ...c }));
  const countries = Object.keys(COUNTRY_PRESETS) as CountryCode[];
  const countryOptions = countries.some((c) => c === s.countryCode)
    ? countries
    : [...countries, s.countryCode as CountryCode];
  const ro = !canEdit;

  function pickCountry(c: string) {
    const p = getPreset(c);
    patch({
      countryCode: c,
      currencyCode: currencyLocked ? s.currencyCode : p.currency,
      timezone: p.timezone,
      locale: p.locale,
      fyStartMonth: p.fy_start_month,
      weekStart: WEEK_START_TO_INT[p.week_start],
      goldUnit: p.gold_unit,
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () =>
        updateHouseholdAction({
          name: s.name,
          countryCode: s.countryCode,
          currencyCode: s.currencyCode,
          timezone: s.timezone,
          locale: s.locale,
          fyStartMonth: s.fyStartMonth,
          weekStart: s.weekStart,
          cycleStartDay: s.cycleStartDay,
          goldUnit: s.goldUnit,
          goldRate22kPerG: s.goldRate22k,
          goldRate24kPerG: s.goldRate24k,
          personalSpendVisibility: s.visibility,
          requireNoteAboveMinor: s.noteAbove,
          defaultReminderTime: fromTimeInput(s.reminderTime) ?? undefined,
        }),
      { success: t("saved") },
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      {ro ? (
        <p
          role="note"
          className="rounded-md border border-border px-3 py-2 text-small text-muted-foreground"
        >
          {t("adminOnly")}
        </p>
      ) : null}
      <FormError message={error} />
      <SectionCard title={t("household.title")}>
        <fieldset disabled={ro} className="flex min-w-0 flex-col gap-4 border-0 p-0">
          <Field label={t("household.name")} error={fieldErrors.name}>
            {(a) => (
              <Input
                id={a.id}
                value={s.name}
                maxLength={80}
                onChange={(e) => patch({ name: e.target.value })}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
          <Field
            label={t("household.country")}
            hint={t("household.countryHint")}
            error={fieldErrors.countryCode}
          >
            {(a) => (
              <NativeSelect
                id={a.id}
                value={s.countryCode}
                onChange={pickCountry}
                describedBy={a.describedBy}
                options={countryOptions.map((c) => ({
                  value: c,
                  label: COUNTRY_PRESETS[c as CountryCode]?.name ?? c,
                }))}
              />
            )}
          </Field>
          <Field
            label={t("household.currency")}
            hint={currencyLocked ? t("household.currencyLocked") : undefined}
            error={fieldErrors.currencyCode}
          >
            {(a) => (
              <CurrencySelect
                id={a.id}
                value={s.currencyCode}
                onChange={(v) => patch({ currencyCode: v })}
                disabled={currencyLocked || ro}
                describedBy={a.describedBy}
                invalid={a.invalid}
              />
            )}
          </Field>
          <Field
            label={t("household.timezone")}
            hint={t("household.timezoneHint")}
            error={fieldErrors.timezone}
          >
            {(a) => (
              <TimezoneInput
                id={a.id}
                value={s.timezone}
                onChange={(v) => patch({ timezone: v })}
                describedBy={a.describedBy}
                invalid={a.invalid}
              />
            )}
          </Field>
          <Field label={t("household.fyStart")}>
            {(a) => (
              <NativeSelect
                id={a.id}
                value={String(s.fyStartMonth)}
                onChange={(v) => patch({ fyStartMonth: Number(v) })}
                options={MONTHS.map((m) => ({ value: String(m), label: monthName(m) }))}
              />
            )}
          </Field>
          <Field label={t("household.weekStart")}>
            {(a) => (
              <NativeSelect
                id={a.id}
                value={String(s.weekStart)}
                onChange={(v) => patch({ weekStart: Number(v) })}
                options={[0, 1, 6].map((d) => ({
                  value: String(d),
                  label: t(`household.weekday.${d}` as "household.weekday.0"),
                }))}
              />
            )}
          </Field>
          <Field
            label={t("household.cycleStart")}
            hint={t("household.cycleStartHint")}
            error={fieldErrors.cycleStartDay}
          >
            {(a) => (
              <NativeSelect
                id={a.id}
                value={String(s.cycleStartDay)}
                onChange={(v) => patch({ cycleStartDay: Number(v) })}
                describedBy={a.describedBy}
                options={Array.from({ length: 28 }, (_, i) => ({
                  value: String(i + 1),
                  label: String(i + 1),
                }))}
              />
            )}
          </Field>
        </fieldset>
      </SectionCard>

      <SectionCard title={t("household.moreTitle")}>
        <fieldset disabled={ro} className="flex min-w-0 flex-col gap-4 border-0 p-0">
          <Field label={t("household.goldUnit")}>
            {(a) => (
              <NativeSelect
                id={a.id}
                value={s.goldUnit}
                onChange={(v) => patch({ goldUnit: v as HouseholdState["goldUnit"] })}
                options={(["gram", "sovereign", "tola"] as const).map((u) => ({
                  value: u,
                  label: t(`household.gold.${u}`),
                }))}
              />
            )}
          </Field>
          <Field
            label={t("household.goldRate22")}
            hint={t("household.goldRateHint")}
            error={fieldErrors.goldRate22kPerG}
          >
            {(a) => (
              <Input
                id={a.id}
                inputMode="decimal"
                value={s.goldRate22k}
                onChange={(e) => patch({ goldRate22k: e.target.value })}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
          <Field label={t("household.goldRate24")} error={fieldErrors.goldRate24kPerG}>
            {(a) => (
              <Input
                id={a.id}
                inputMode="decimal"
                value={s.goldRate24k}
                onChange={(e) => patch({ goldRate24k: e.target.value })}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
          <Field label={t("household.visibility")} hint={t("household.visibilityHint")}>
            {(a) => (
              <NativeSelect
                id={a.id}
                value={s.visibility}
                describedBy={a.describedBy}
                onChange={(v) => patch({ visibility: v as HouseholdState["visibility"] })}
                options={[
                  { value: "everyone", label: t("household.visEveryone") },
                  { value: "admins", label: t("household.visAdmins") },
                  { value: "self", label: t("household.visSelf") },
                ]}
              />
            )}
          </Field>
          <Field
            label={t("household.noteAbove")}
            hint={t("household.noteAboveHint")}
            error={fieldErrors.requireNoteAboveMinor}
          >
            {(a) => (
              <Input
                id={a.id}
                inputMode="decimal"
                value={s.noteAbove}
                onChange={(e) => patch({ noteAbove: e.target.value })}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
          <Field label={t("household.reminderTime")}>
            {(a) => (
              <Input
                id={a.id}
                type="time"
                value={s.reminderTime}
                onChange={(e) => patch({ reminderTime: e.target.value })}
                className="w-40"
              />
            )}
          </Field>
        </fieldset>
      </SectionCard>

      {canEdit ? (
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("saving") : t("save")}
        </Button>
      ) : null}
    </form>
  );
}
