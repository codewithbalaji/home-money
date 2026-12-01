"use client";

import { fromMinor } from "@home-money/backend/money";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  addGoalSavedAction,
  deleteGoalAction,
  saveGoalAction,
  setGoalStatusAction,
} from "@/app/(app)/plan/actions";
import { AmountText } from "@/components/amount-text";
import { DateText } from "@/components/overview/date-text";
import { ProgressBar } from "@/components/plan/progress";
import { Field, FormError, NativeSelect, SectionCard } from "@/components/settings/form-bits";
import { useAction } from "@/components/settings/use-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettings } from "@/lib/settings";

export interface GoalView {
  goalId: string;
  name: string;
  status: "active" | "achieved" | "archived";
  targetMinor: bigint;
  savedMinor: bigint;
  remainingMinor: bigint;
  pct: number;
  targetOn: string | null;
  daysLeft: number | null;
  monthlyNeededMinor: bigint | null;
  debtId: string | null;
  isReached: boolean;
}

function GoalForm({
  goal,
  debts,
  onDone,
}: {
  goal?: GoalView;
  debts: { id: string; name: string }[];
  onDone: () => void;
}) {
  const t = useTranslations("webPlan");
  const { prefs } = useSettings();
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? fromMinor(goal.targetMinor, prefs.currency) : "");
  const [targetOn, setTargetOn] = useState(goal?.targetOn ?? "");
  const [debtId, setDebtId] = useState(goal?.debtId ?? "");
  const [saved, setSaved] = useState(goal ? fromMinor(goal.savedMinor, prefs.currency) : "");
  const { run, pending, fieldErrors, error } = useAction();
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveGoalAction({ id: goal?.goalId, name, target, targetOn, debtId, saved }), {
          success: goal ? t("goals.updated") : t("goals.added"),
          onOk: () => {
            if (!goal) {
              setName("");
              setTarget("");
              setTargetOn("");
              setDebtId("");
              setSaved("");
            }
            onDone();
          },
        });
      }}
    >
      <FormError message={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("goals.name")} error={fieldErrors.name}>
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
        <Field label={t("goals.target")} error={fieldErrors.target}>
          {(a) => (
            <Input
              id={a.id}
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              aria-invalid={a.invalid || undefined}
              aria-describedby={a.describedBy}
            />
          )}
        </Field>
        <Field label={t("goals.targetOn")} hint={t("goals.optional")} error={fieldErrors.targetOn}>
          {(a) => (
            <Input
              id={a.id}
              type="date"
              value={targetOn}
              onChange={(e) => setTargetOn(e.target.value)}
              aria-invalid={a.invalid || undefined}
              aria-describedby={a.describedBy}
            />
          )}
        </Field>
        {debts.length > 0 ? (
          <Field label={t("goals.debt")} hint={t("goals.debtHint")}>
            {(a) => (
              <NativeSelect
                id={a.id}
                value={debtId}
                onChange={setDebtId}
                options={[
                  { value: "", label: t("goals.noDebt") },
                  ...debts.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            )}
          </Field>
        ) : null}
        {!debtId ? (
          <Field label={t("goals.saved")} hint={t("goals.optional")} error={fieldErrors.saved}>
            {(a) => (
              <Input
                id={a.id}
                inputMode="decimal"
                value={saved}
                onChange={(e) => setSaved(e.target.value)}
                aria-invalid={a.invalid || undefined}
                aria-describedby={a.describedBy}
              />
            )}
          </Field>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {goal ? t("save") : t("goals.add")}
        </Button>
        {goal ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function AddSaved({ id, onDone }: { id: string; onDone: () => void }) {
  const t = useTranslations("webPlan");
  const [amount, setAmount] = useState("");
  const { run, pending, fieldErrors } = useAction();
  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addGoalSavedAction(id, amount), { success: t("goals.savedAdded"), onOk: onDone });
      }}
    >
      <Field label={t("goals.addSavedLabel")} error={fieldErrors.amount} className="w-44">
        {(a) => (
          <Input
            id={a.id}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Button type="submit" disabled={pending}>
        {t("goals.addSavedSubmit")}
      </Button>
      <Button type="button" variant="ghost" onClick={onDone}>
        {t("cancel")}
      </Button>
    </form>
  );
}

function GoalCard({ goal, debts }: { goal: GoalView; debts: { id: string; name: string }[] }) {
  const t = useTranslations("webPlan");
  const [mode, setMode] = useState<"edit" | "saved" | "confirm" | null>(null);
  const act = useAction();
  const active = goal.status === "active";
  const setStatus = (status: "active" | "achieved" | "archived", success: string) =>
    act.run(() => setGoalStatusAction(goal.goalId, status), { success, toastError: true });
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-base font-semibold">{goal.name}</h3>
        <span className="flex gap-1.5">
          {goal.isReached ? <Badge variant="income">{t("goals.reached")}</Badge> : null}
          {goal.status !== "active" ? <Badge>{t(`goals.status.${goal.status}`)}</Badge> : null}
          {goal.debtId ? <Badge>{t("goals.linkedLoan")}</Badge> : null}
        </span>
      </div>
      <ProgressBar pct={goal.pct} label={t("goals.barLabel", { name: goal.name })} />
      <p className="flex flex-wrap items-center gap-x-1.5 text-small text-text-muted">
        <AmountText minor={goal.savedMinor} size="sm" />
        <span>{t("goals.of")}</span>
        <AmountText minor={goal.targetMinor} size="sm" />
        <span>{t("goals.pct", { pct: Math.round(goal.pct) })}</span>
      </p>
      {goal.targetOn ? (
        <p className="text-small text-text-muted">
          {t("goals.by")} <DateText iso={goal.targetOn} />
          {goal.daysLeft !== null && goal.daysLeft >= 0
            ? ` · ${t("goals.daysLeft", { days: goal.daysLeft })}`
            : ""}
          {active && goal.monthlyNeededMinor !== null && !goal.isReached ? (
            <>
              {" · "}
              {t("goals.monthlyNeeded")} <AmountText minor={goal.monthlyNeededMinor} size="sm" />
            </>
          ) : null}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {active && !goal.debtId ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setMode("saved")}>
            {t("goals.addSaved")}
            <span className="sr-only"> {goal.name}</span>
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="outline" onClick={() => setMode("edit")}>
          {t("edit")}
          <span className="sr-only"> {goal.name}</span>
        </Button>
        {active ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={act.pending}
              onClick={() => setStatus("achieved", t("goals.achievedDone"))}
            >
              {t("goals.achieve")}
              <span className="sr-only"> {goal.name}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={act.pending}
              onClick={() => setStatus("archived", t("goals.archivedDone"))}
            >
              {t("goals.archive")}
              <span className="sr-only"> {goal.name}</span>
            </Button>
          </>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={act.pending}
            onClick={() => setStatus("active", t("goals.reopenedDone"))}
          >
            {t("goals.reopen")}
            <span className="sr-only"> {goal.name}</span>
          </Button>
        )}
        {mode === "confirm" ? (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={act.pending}
            onClick={() =>
              act.run(() => deleteGoalAction(goal.goalId), {
                success: t("goals.deleted"),
                toastError: true,
              })
            }
          >
            {t("goals.confirmDelete")}
          </Button>
        ) : (
          <Button type="button" size="sm" variant="ghost" onClick={() => setMode("confirm")}>
            {t("goals.delete")}
            <span className="sr-only"> {goal.name}</span>
          </Button>
        )}
      </div>
      {mode === "edit" ? <GoalForm goal={goal} debts={debts} onDone={() => setMode(null)} /> : null}
      {mode === "saved" ? <AddSaved id={goal.goalId} onDone={() => setMode(null)} /> : null}
    </li>
  );
}

export function GoalsPanel({
  goals,
  debts,
}: {
  goals: GoalView[];
  debts: { id: string; name: string }[];
}) {
  const t = useTranslations("webPlan");
  const active = goals.filter((g) => g.status === "active");
  const done = goals.filter((g) => g.status !== "active");
  return (
    <SectionCard title={t("goals.title")} description={t("goals.description")}>
      {active.length === 0 ? (
        <p className="text-base text-text-muted">{t("goals.empty")}</p>
      ) : (
        <ul aria-label={t("goals.title")} className="grid gap-3 lg:grid-cols-2">
          {active.map((g) => (
            <GoalCard key={g.goalId} goal={g} debts={debts} />
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <h3 className="text-base font-semibold">{t("goals.addTitle")}</h3>
        <GoalForm debts={debts} onDone={() => {}} />
      </div>
      {done.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="text-base font-semibold">{t("goals.finishedTitle")}</h3>
          <ul aria-label={t("goals.finishedTitle")} className="grid gap-3 lg:grid-cols-2">
            {done.map((g) => (
              <GoalCard key={g.goalId} goal={g} debts={debts} />
            ))}
          </ul>
        </div>
      ) : null}
    </SectionCard>
  );
}
