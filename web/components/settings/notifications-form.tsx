"use client";

import { useTranslations } from "next-intl";
import { controlClass, Field, SectionCard, Toggle } from "./form-bits";
import { fromTimeInput } from "./mappers";
import { useAutosave } from "./use-autosave";

export interface NotificationState {
  notifyDailyNudge: boolean;
  dailyNudgeTime: string;
  notifyBills: boolean;
  notifyDebtDates: boolean;
  notifyMonthlySummary: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export function NotificationsForm({ initial }: { initial: NotificationState }) {
  const t = useTranslations("webSettings");
  const [s, set] = useAutosave<NotificationState>(
    initial,
    (c) => ({
      ...c,
      dailyNudgeTime: c.dailyNudgeTime === undefined ? undefined : fromTimeInput(c.dailyNudgeTime),
      quietHoursStart:
        c.quietHoursStart === undefined ? undefined : fromTimeInput(c.quietHoursStart),
      quietHoursEnd: c.quietHoursEnd === undefined ? undefined : fromTimeInput(c.quietHoursEnd),
    }),
    t("saved"),
  );
  return (
    <>
      <p className="text-small text-muted-foreground">{t("notif.intro")}</p>
      <SectionCard title={t("notif.title")}>
        <Toggle
          label={t("notif.dailyNudge")}
          checked={s.notifyDailyNudge}
          onChange={(v) => set({ notifyDailyNudge: v })}
        />
        {s.notifyDailyNudge ? (
          <Field label={t("notif.dailyNudgeTime")}>
            {(a) => (
              <input
                id={a.id}
                type="time"
                value={s.dailyNudgeTime}
                onChange={(e) => set({ dailyNudgeTime: e.target.value })}
                className={`${controlClass} w-40`}
              />
            )}
          </Field>
        ) : null}
        <Toggle
          label={t("notif.bills")}
          checked={s.notifyBills}
          onChange={(v) => set({ notifyBills: v })}
        />
        <Toggle
          label={t("notif.debtDates")}
          checked={s.notifyDebtDates}
          onChange={(v) => set({ notifyDebtDates: v })}
        />
        <Toggle
          label={t("notif.monthlySummary")}
          checked={s.notifyMonthlySummary}
          onChange={(v) => set({ notifyMonthlySummary: v })}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-small font-medium">{t("notif.quietHours")}</legend>
          <div className="flex flex-wrap gap-4">
            <Field label={t("notif.quietFrom")}>
              {(a) => (
                <input
                  id={a.id}
                  type="time"
                  value={s.quietHoursStart}
                  onChange={(e) => set({ quietHoursStart: e.target.value })}
                  className={`${controlClass} w-40`}
                />
              )}
            </Field>
            <Field label={t("notif.quietTo")}>
              {(a) => (
                <input
                  id={a.id}
                  type="time"
                  value={s.quietHoursEnd}
                  onChange={(e) => set({ quietHoursEnd: e.target.value })}
                  className={`${controlClass} w-40`}
                />
              )}
            </Field>
          </div>
          <p className="text-small text-muted-foreground">{t("notif.quietHint")}</p>
        </fieldset>
      </SectionCard>
    </>
  );
}
