"use client";

import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import {
  debtPayoff,
  parseMinor,
  parsePercentBps,
  parseWholeNumber,
  refinance,
  safeToInvestAmount,
  sip,
} from "@/components/plan/calc";
import { Field, NativeSelect, SectionCard } from "@/components/settings/form-bits";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSettings } from "@/lib/settings";

export interface CalcDebt {
  id: string;
  name: string;
  outstandingMinor: bigint;
  rateBps: number | null;
  emiMinor: bigint | null;
  monthsLeft: number | null;
}

export interface CalcDefaults {
  monthsOfIncome: number;
  incomeMinor: bigint;
  fixedMinor: bigint;
  debtPlanMinor: bigint;
}

function TextField({
  label,
  value,
  onChange,
  hint,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  suffix?: string;
}) {
  return (
    <Field label={suffix ? `${label} (${suffix})` : label} hint={hint}>
      {(a) => (
        <Input
          id={a.id}
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={a.describedBy}
        />
      )}
    </Field>
  );
}

function Result({ children }: { children: React.ReactNode }) {
  return (
    <div
      aria-live="polite"
      className="flex flex-col gap-2 rounded-lg border border-border bg-muted p-4 text-base"
    >
      {children}
    </div>
  );
}

const pctText = (bps: number | null) => (bps === null ? "" : String(bps / 100));

/* ------------------------------------------------------------------ debt payoff */
function DebtPayoff({ debts, today }: { debts: CalcDebt[]; today: string }) {
  const t = useTranslations("webPlan.calc");
  const { money, date, prefs } = useSettings();
  const usable = debts.filter((d) => d.rateBps !== null && d.emiMinor !== null && d.emiMinor > 0n);
  const [id, setId] = useState(usable[0]?.id ?? "");
  const [extra, setExtra] = useState("");
  const debt = usable.find((d) => d.id === id);
  const extraMinor = parseMinor(extra, prefs.currency);
  const r = useMemo(
    () =>
      debt && extraMinor !== null && extraMinor > 0n
        ? debtPayoff({
            outstanding: debt.outstandingMinor,
            rateBps: debt.rateBps ?? 0,
            emi: debt.emiMinor ?? 0n,
            extraMonthly: extraMinor,
            startOn: today,
          })
        : null,
    [debt, extraMinor, today],
  );
  if (usable.length === 0) return <p className="text-base text-text-muted">{t("debt.none")}</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <Field label={t("debt.pick")}>
          {(a) => (
            <NativeSelect
              id={a.id}
              value={id}
              onChange={setId}
              options={usable.map((d) => ({ value: d.id, label: d.name }))}
            />
          )}
        </Field>
        {debt ? (
          <p className="text-small text-text-muted">
            {t("debt.facts", {
              outstanding: money(debt.outstandingMinor),
              rate: pctText(debt.rateBps),
              emi: money(debt.emiMinor ?? 0n),
            })}
          </p>
        ) : null}
        <TextField
          label={t("debt.extra")}
          value={extra}
          onChange={setExtra}
          hint={t("debt.extraHint")}
        />
      </div>
      <Result>
        {r === null ? (
          <p className="text-text-muted">{t("fillIn")}</p>
        ) : r.base.neverPaysOff ? (
          <p>{t("debt.neverBase")}</p>
        ) : r.withExtra.neverPaysOff ? (
          <p>{t("debt.neverBase")}</p>
        ) : (
          <>
            <p>
              {t("debt.baseLine", {
                date: r.base.payoffDate ? date(r.base.payoffDate) : "-",
                months: r.base.months,
                interest: money(r.base.totalInterest),
              })}
            </p>
            <p>
              {t("debt.extraLine", {
                extra: money(extraMinor ?? 0n),
                date: r.withExtra.payoffDate ? date(r.withExtra.payoffDate) : "-",
                months: r.withExtra.months,
                interest: money(r.withExtra.totalInterest),
              })}
            </p>
            {r.saved ? (
              <p className="font-semibold">
                {t("debt.saved", {
                  amount: money(r.saved.interestSaved),
                  months: r.saved.monthsSaved,
                })}
              </p>
            ) : null}
          </>
        )}
      </Result>
    </div>
  );
}

/* ------------------------------------------------------------------ refinance */
function Refinance({ debts }: { debts: CalcDebt[] }) {
  const t = useTranslations("webPlan.calc");
  const { money, prefs } = useSettings();
  const [pick, setPick] = useState("");
  const [outstanding, setOutstanding] = useState("");
  const [oldRate, setOldRate] = useState("");
  const [newRate, setNewRate] = useState("");
  const [months, setMonths] = useState("");
  const [fee, setFee] = useState("0");

  const fill = (id: string) => {
    setPick(id);
    const d = debts.find((x) => x.id === id);
    if (!d) return;
    setOutstanding(fromMinor(d.outstandingMinor, prefs.currency));
    setOldRate(pctText(d.rateBps));
    setMonths(d.monthsLeft ? String(d.monthsLeft) : "");
  };
  const o = parseMinor(outstanding, prefs.currency);
  const or = parsePercentBps(oldRate);
  const nr = parsePercentBps(newRate);
  const m = parseWholeNumber(months, 600);
  const f = parseMinor(fee || "0", prefs.currency);
  const r = useMemo(
    () =>
      o !== null && o > 0n && or !== null && nr !== null && m !== null && f !== null
        ? refinance({ outstanding: o, oldRateBps: or, newRateBps: nr, months: m, feeMinor: f })
        : null,
    [o, or, nr, m, f],
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid gap-3 sm:grid-cols-2">
        {debts.length > 0 ? (
          <Field label={t("refi.pick")} className="sm:col-span-2">
            {(a) => (
              <NativeSelect
                id={a.id}
                value={pick}
                onChange={fill}
                options={[
                  { value: "", label: t("refi.manual") },
                  ...debts.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            )}
          </Field>
        ) : null}
        <TextField label={t("refi.outstanding")} value={outstanding} onChange={setOutstanding} />
        <TextField label={t("refi.months")} value={months} onChange={setMonths} />
        <TextField label={t("refi.oldRate")} suffix="%" value={oldRate} onChange={setOldRate} />
        <TextField label={t("refi.newRate")} suffix="%" value={newRate} onChange={setNewRate} />
        <TextField label={t("refi.fee")} value={fee} onChange={setFee} hint={t("refi.feeHint")} />
      </div>
      <Result>
        {r === null ? (
          <p className="text-text-muted">{t("fillIn")}</p>
        ) : (
          <>
            <p>{t("refi.emi", { old: money(r.oldEmi), next: money(r.newEmi) })}</p>
            <p>
              {r.emiDifference >= 0n
                ? t("refi.emiLess", { amount: money(r.emiDifference) })
                : t("refi.emiMore", { amount: money(-r.emiDifference) })}
            </p>
            <p>
              {r.interestDifference >= 0n
                ? t("refi.interestLess", { amount: money(r.interestDifference) })
                : t("refi.interestMore", { amount: money(-r.interestDifference) })}
            </p>
            <p className="font-semibold">
              {r.netSaving >= 0n
                ? t("refi.netSaving", { amount: money(r.netSaving) })
                : t("refi.netCost", { amount: money(-r.netSaving) })}
            </p>
            <p className="text-small text-text-muted">
              {r.breakEvenMonths === null
                ? t("refi.noBreakEven")
                : r.feeMinor === 0n
                  ? t("refi.noFee")
                  : t("refi.breakEven", { months: r.breakEvenMonths })}
            </p>
          </>
        )}
      </Result>
    </div>
  );
}

/* ------------------------------------------------------------------ SIP */
function Sip() {
  const t = useTranslations("webPlan.calc");
  const { money, prefs } = useSettings();
  const [monthly, setMonthly] = useState("");
  const [years, setYears] = useState("10");
  const [rate, setRate] = useState("12");
  const mm = parseMinor(monthly, prefs.currency);
  const yy = parseWholeNumber(years, 60);
  const bps = parsePercentBps(rate);
  const r = useMemo(
    () =>
      mm !== null && mm > 0n && yy !== null && bps !== null
        ? sip({ monthly: mm, returnBps: bps, years: yy })
        : null,
    [mm, yy, bps],
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label={t("sip.monthly")} value={monthly} onChange={setMonthly} />
        <TextField label={t("sip.years")} value={years} onChange={setYears} />
        <TextField label={t("sip.rate")} suffix="%" value={rate} onChange={setRate} />
      </div>
      <Result>
        {r === null || yy === null ? (
          <p className="text-text-muted">{t("fillIn")}</p>
        ) : (
          <>
            <p className="font-semibold">
              {t("sip.future", { years: yy, amount: money(r.futureValue) })}
            </p>
            <p>{t("sip.invested", { amount: money(r.invested) })}</p>
            <p>{t("sip.gains", { amount: money(r.gains) })}</p>
            <p className="text-small text-text-muted">{t("sip.note")}</p>
          </>
        )}
      </Result>
    </div>
  );
}

/* ------------------------------------------------------------------ safe to invest */
function Safe({ defaults }: { defaults: CalcDefaults }) {
  const t = useTranslations("webPlan.calc");
  const { money, prefs } = useSettings();
  const start = (v: bigint) => (v > 0n ? fromMinor(v, prefs.currency) : "");
  const [income, setIncome] = useState(start(defaults.incomeMinor));
  const [fixed, setFixed] = useState(start(defaults.fixedMinor));
  const [debt, setDebt] = useState(start(defaults.debtPlanMinor));
  const [emergency, setEmergency] = useState("0");
  const i = parseMinor(income, prefs.currency);
  const fx = parseMinor(fixed || "0", prefs.currency);
  const d = parseMinor(debt || "0", prefs.currency);
  const e = parseMinor(emergency || "0", prefs.currency);
  const r = useMemo(
    () =>
      i !== null && fx !== null && d !== null && e !== null
        ? safeToInvestAmount({ income: i, fixedCosts: fx, debtPlan: d, emergencyTopUp: e })
        : null,
    [i, fx, d, e],
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={t("safe.income")}
          value={income}
          onChange={setIncome}
          hint={
            defaults.monthsOfIncome > 0
              ? t("safe.incomeHint", { months: defaults.monthsOfIncome })
              : t("safe.noHistory")
          }
        />
        <TextField
          label={t("safe.fixed")}
          value={fixed}
          onChange={setFixed}
          hint={t("safe.fixedHint")}
        />
        <TextField
          label={t("safe.debt")}
          value={debt}
          onChange={setDebt}
          hint={t("safe.debtHint")}
        />
        <TextField label={t("safe.emergency")} value={emergency} onChange={setEmergency} />
      </div>
      <Result>
        {r === null ? (
          <p className="text-text-muted">{t("fillIn")}</p>
        ) : r.shortfall > 0n ? (
          <>
            <p className="font-semibold">{t("safe.shortfall", { amount: money(r.shortfall) })}</p>
            <p className="text-small text-text-muted">{t("safe.shortfallNote")}</p>
          </>
        ) : (
          <>
            <p className="font-semibold">{t("safe.left", { amount: money(r.amount) })}</p>
            <p className="text-small text-text-muted">
              {t("safe.breakdown", {
                income: money(r.breakdown.monthlyIncome),
                fixed: money(r.breakdown.fixedCosts),
                debt: money(r.breakdown.debtPlan),
                emergency: money(r.breakdown.emergencyTopUp),
              })}
            </p>
          </>
        )}
      </Result>
    </div>
  );
}

export default function Calculators({
  debts,
  defaults,
  today,
}: {
  debts: CalcDebt[];
  defaults: CalcDefaults;
  today: string;
}) {
  const t = useTranslations("webPlan.calc");
  return (
    <SectionCard title={t("title")} description={t("description")}>
      <Tabs defaultValue="debt">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="debt">{t("tabs.debt")}</TabsTrigger>
          <TabsTrigger value="refi">{t("tabs.refi")}</TabsTrigger>
          <TabsTrigger value="sip">{t("tabs.sip")}</TabsTrigger>
          <TabsTrigger value="safe">{t("tabs.safe")}</TabsTrigger>
        </TabsList>
        <TabsContent value="debt">
          <DebtPayoff debts={debts} today={today} />
        </TabsContent>
        <TabsContent value="refi">
          <Refinance debts={debts} />
        </TabsContent>
        <TabsContent value="sip">
          <Sip />
        </TabsContent>
        <TabsContent value="safe">
          <Safe defaults={defaults} />
        </TabsContent>
      </Tabs>
    </SectionCard>
  );
}
