"use client";

import { COUNTRY_PRESETS, type CountryCode, getPreset } from "@home-money/backend/locale";
import { Check, Copy, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  createHouseholdAction,
  joinHouseholdAction,
  type OnboardingWallet,
  saveWalletsAction,
} from "@/app/onboarding/actions";
import { Field, FormError, NativeSelect } from "@/components/settings/form-bits";
import { CurrencySelect, TimezoneInput } from "@/components/settings/locale-fields";
import { WEEK_START_TO_INT } from "@/components/settings/mappers";
import { notify } from "@/components/settings/notify";
import { useAction } from "@/components/settings/use-action";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeCodeInput } from "./code";

type View = "choose" | "create" | "wallets" | "done" | "join";

interface WalletRow {
  key: string;
  id?: string;
  name: string;
  kind: OnboardingWallet["kind"];
  openingBalance: string;
}

const COUNTRIES = Object.keys(COUNTRY_PRESETS) as CountryCode[];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

function monthName(m: number) {
  return new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, m - 1, 1)),
  );
}

export function OnboardingFlow({ signOutSlot }: { signOutSlot: React.ReactNode }) {
  const t = useTranslations("webOnboarding");
  const [view, setView] = useState<View>("choose");
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {view === "choose" ? (
        <Choose onCreate={() => setView("create")} onJoin={() => setView("join")} />
      ) : null}
      {view === "create" ? (
        <CreateStep
          onBack={() => setView("choose")}
          onDone={(w) => {
            setWallets(w.map((x) => ({ key: x.id, ...x })));
            setView("wallets");
          }}
        />
      ) : null}
      {view === "wallets" ? (
        <WalletsStep
          rows={wallets}
          setRows={setWallets}
          onDone={(code) => {
            setInviteCode(code);
            setView("done");
          }}
        />
      ) : null}
      {view === "done" ? <DoneStep code={inviteCode} /> : null}
      {view === "join" ? <JoinStep onBack={() => setView("choose")} /> : null}
      {view === "choose" || view === "join" ? signOutSlot : null}
      <span className="sr-only" aria-live="polite">
        {view === "wallets" ? t("step2Title") : ""}
      </span>
    </div>
  );
}

function Choose({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  const t = useTranslations("webOnboarding");
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-section font-semibold">{t("chooseTitle")}</h2>
      <Button size="lg" onClick={onCreate} className="h-auto flex-col items-start gap-1 py-3">
        <span>{t("createChoice")}</span>
        <span className="text-small font-normal opacity-90">{t("createChoiceHint")}</span>
      </Button>
      <Button
        size="lg"
        variant="outline"
        onClick={onJoin}
        className="h-auto flex-col items-start gap-1 py-3"
      >
        <span>{t("joinChoice")}</span>
        <span className="text-small font-normal text-muted-foreground">{t("joinChoiceHint")}</span>
      </Button>
    </section>
  );
}

function CreateStep({
  onBack,
  onDone,
}: {
  onBack: () => void;
  onDone: (w: OnboardingWallet[]) => void;
}) {
  const t = useTranslations("webOnboarding");
  const [country, setCountry] = useState<CountryCode>("IN");
  const preset = getPreset(country);
  const [currency, setCurrency] = useState<string>(preset.currency);
  const [timezone, setTimezone] = useState<string>(preset.timezone);
  const [locale, setLocale] = useState<string>(preset.locale);
  const [fy, setFy] = useState<number>(preset.fy_start_month);
  const [week, setWeek] = useState<number>(WEEK_START_TO_INT[preset.week_start]);
  const [name, setName] = useState("");
  const [me, setMe] = useState("");
  const { run, pending, fieldErrors, error } = useAction();

  function pickCountry(c: CountryCode) {
    const p = getPreset(c);
    setCountry(c);
    setCurrency(p.currency);
    setTimezone(p.timezone);
    setLocale(p.locale);
    setFy(p.fy_start_month);
    setWeek(WEEK_START_TO_INT[p.week_start]);
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            createHouseholdAction({
              name,
              displayName: me,
              countryCode: country,
              currencyCode: currency,
              timezone,
              locale,
              fyStartMonth: fy,
              weekStart: week,
            }),
          { onOk: (d) => onDone(d.wallets) },
        );
      }}
    >
      <p className="text-small text-muted-foreground">{t("stepOf", { current: 1, total: 3 })}</p>
      <h2 className="text-section font-semibold">{t("step1Title")}</h2>
      <FormError message={error} />
      <Field label={t("country")} hint={t("countryHint")} error={fieldErrors.countryCode}>
        {(a) => (
          <NativeSelect
            id={a.id}
            value={country}
            onChange={(v) => pickCountry(v as CountryCode)}
            describedBy={a.describedBy}
            invalid={a.invalid}
            options={COUNTRIES.map((c) => ({ value: c, label: COUNTRY_PRESETS[c].name }))}
          />
        )}
      </Field>
      <Field label={t("householdName")} hint={t("householdNameHint")} error={fieldErrors.name}>
        {(a) => (
          <Input
            id={a.id}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            autoComplete="off"
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Field label={t("yourName")} hint={t("yourNameHint")} error={fieldErrors.displayName}>
        {(a) => (
          <Input
            id={a.id}
            value={me}
            onChange={(e) => setMe(e.target.value)}
            maxLength={40}
            autoComplete="name"
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>

      <details className="rounded-md border border-border px-3 py-2">
        <summary className="cursor-pointer text-small font-medium">{t("moreOptions")}</summary>
        <div className="mt-3 flex flex-col gap-4">
          <Field label={t("currency")} error={fieldErrors.currencyCode}>
            {(a) => (
              <CurrencySelect
                id={a.id}
                value={currency}
                onChange={setCurrency}
                describedBy={a.describedBy}
                invalid={a.invalid}
              />
            )}
          </Field>
          <Field label={t("timezone")} error={fieldErrors.timezone}>
            {(a) => (
              <TimezoneInput
                id={a.id}
                value={timezone}
                onChange={setTimezone}
                describedBy={a.describedBy}
                invalid={a.invalid}
              />
            )}
          </Field>
          <Field label={t("locale")} error={fieldErrors.locale}>
            {(a) => (
              <Input
                id={a.id}
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
          <Field label={t("fyStart")}>
            {(a) => (
              <NativeSelect
                id={a.id}
                value={String(fy)}
                onChange={(v) => setFy(Number(v))}
                options={MONTHS.map((m) => ({ value: String(m), label: monthName(m) }))}
              />
            )}
          </Field>
          <Field label={t("weekStart")}>
            {(a) => (
              <NativeSelect
                id={a.id}
                value={String(week)}
                onChange={(v) => setWeek(Number(v))}
                options={[0, 1, 6].map((d) => ({
                  value: String(d),
                  label: new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(
                    new Date(Date.UTC(2026, 11, 6 + d)),
                  ),
                }))}
              />
            )}
          </Field>
        </div>
      </details>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("creating") : t("createHousehold")}
      </Button>
      <Button type="button" variant="ghost" onClick={onBack}>
        {t("back")}
      </Button>
    </form>
  );
}

function WalletsStep({
  rows,
  setRows,
  onDone,
}: {
  rows: WalletRow[];
  setRows: (r: WalletRow[]) => void;
  onDone: (code: string | null) => void;
}) {
  const t = useTranslations("webOnboarding");
  const { run, pending, error, fieldErrors } = useAction();
  const update = (key: string, patch: Partial<WalletRow>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveWalletsAction(
              rows.map(({ id, name, kind, openingBalance }) => ({
                id,
                name,
                kind,
                openingBalance,
              })),
            ),
          { onOk: (d) => onDone(d.inviteCode) },
        );
      }}
    >
      <p className="text-small text-muted-foreground">{t("stepOf", { current: 2, total: 3 })}</p>
      <h2 className="text-section font-semibold">{t("step2Title")}</h2>
      <p className="text-small text-muted-foreground">{t("step2Body")}</p>
      <FormError message={error ?? Object.values(fieldErrors)[0]} />
      <ul className="flex flex-col gap-4">
        {rows.map((r) => (
          <li key={r.key} className="flex flex-col gap-3 rounded-md border border-border p-3">
            <Field label={t("walletName")}>
              {(a) => (
                <Input
                  id={a.id}
                  value={r.name}
                  maxLength={80}
                  onChange={(e) => update(r.key, { name: e.target.value })}
                />
              )}
            </Field>
            <Field label={t("openingBalance")}>
              {(a) => (
                <Input
                  id={a.id}
                  value={r.openingBalance}
                  inputMode="decimal"
                  onChange={(e) => update(r.key, { openingBalance: e.target.value })}
                />
              )}
            </Field>
            {!r.id ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
              >
                <X /> {t("removeWallet")}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          setRows([
            ...rows,
            {
              key: `new-${rows.length}-${Date.now()}`,
              name: "",
              kind: "bank",
              openingBalance: "0",
            },
          ])
        }
      >
        <Plus /> {t("addWallet")}
      </Button>
      <Button type="submit" size="lg" disabled={pending}>
        {t("continue")}
      </Button>
    </form>
  );
}

function DoneStep({ code }: { code: string | null }) {
  const t = useTranslations("webOnboarding");
  const [copied, setCopied] = useState(false);
  return (
    <section className="flex flex-col gap-4">
      <p className="text-small text-muted-foreground">{t("stepOf", { current: 3, total: 3 })}</p>
      <h2 className="text-section font-semibold">{t("step3Title")}</h2>
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
        <h3 className="font-semibold">{t("inviteTitle")}</h3>
        {code ? (
          <>
            <p className="text-small text-muted-foreground">{t("inviteBody")}</p>
            <div className="flex items-center justify-between gap-3">
              <p className="sr-only">{t("inviteCode")}</p>
              <code
                data-testid="invite-code"
                className="text-stat font-semibold tracking-widest tabular-nums"
              >
                {code}
              </code>
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    setCopied(true);
                    notify("success", t("codeCopied"));
                  } catch {
                    /* clipboard blocked: the code is visible */
                  }
                }}
              >
                {copied ? <Check /> : <Copy />} {t("copyCode")}
              </Button>
            </div>
          </>
        ) : (
          <p className="text-small text-muted-foreground">{t("inviteUnavailable")}</p>
        )}
      </div>
      {/* Plain link: the layout must re-read the new membership. */}
      <a href="/" className={buttonVariants({ size: "lg" })}>
        {t("goHome")}
      </a>
    </section>
  );
}

function JoinStep({ onBack }: { onBack: () => void }) {
  const t = useTranslations("webOnboarding");
  const [code, setCode] = useState("");
  const [me, setMe] = useState("");
  const { run, pending, fieldErrors, error } = useAction();
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => joinHouseholdAction({ code, displayName: me }));
      }}
    >
      <h2 className="text-section font-semibold">{t("joinTitle")}</h2>
      <p className="text-small text-muted-foreground">{t("joinBody")}</p>
      <FormError message={error} />
      <Field label={t("code")} hint={t("codeHint")} error={fieldErrors.code}>
        {(a) => (
          <Input
            id={a.id}
            value={code}
            onChange={(e) => setCode(normalizeCodeInput(e.target.value))}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={6}
            className="text-center tracking-widest uppercase"
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Field label={t("yourName")} hint={t("yourNameHint")} error={fieldErrors.displayName}>
        {(a) => (
          <Input
            id={a.id}
            value={me}
            onChange={(e) => setMe(e.target.value)}
            maxLength={40}
            autoComplete="name"
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("joining") : t("join")}
      </Button>
      <Button type="button" variant="ghost" onClick={onBack}>
        {t("back")}
      </Button>
    </form>
  );
}
