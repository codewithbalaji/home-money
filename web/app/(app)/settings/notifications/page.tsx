import { getTranslations } from "next-intl/server";

import { toTimeInput } from "@/components/settings/mappers";
import { NotificationsForm } from "@/components/settings/notifications-form";
import { requireContext } from "@/components/settings/server";
import { PageHeader } from "@/components/shell/page-header";

export default async function NotificationsPage() {
  const [ctx, t] = await Promise.all([requireContext(), getTranslations("webSettings")]);
  const p = ctx.preferences;
  return (
    <>
      <PageHeader title={t("nav.notifications")} />
      <NotificationsForm
        initial={{
          notifyDailyNudge: p?.notify_daily_nudge ?? true,
          dailyNudgeTime: toTimeInput(p?.daily_nudge_time ?? ctx.settings.default_reminder_time),
          notifyBills: p?.notify_bills ?? true,
          notifyDebtDates: p?.notify_debt_dates ?? true,
          notifyMonthlySummary: p?.notify_monthly_summary ?? true,
          quietHoursStart: toTimeInput(p?.quiet_hours_start ?? "22:30"),
          quietHoursEnd: toTimeInput(p?.quiet_hours_end ?? "07:00"),
        }}
      />
    </>
  );
}
