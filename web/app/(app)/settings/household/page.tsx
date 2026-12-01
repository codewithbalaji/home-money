import { fromMinor } from "@home-money/backend/money";
import { getTranslations } from "next-intl/server";

import { HouseholdForm } from "@/components/settings/household-form";
import { toTimeInput } from "@/components/settings/mappers";
import { apiClient, requireContext } from "@/components/settings/server";
import { PageHeader } from "@/components/shell/page-header";

export default async function HouseholdPage() {
  const [ctx, t] = await Promise.all([requireContext(), getTranslations("webSettings")]);
  const h = ctx.household;
  const s = ctx.settings;
  // Cheap existence check (limit 1, no exact count): currency locks after the first transaction.
  const { data } = await (await apiClient()).from("transactions").select("id").limit(1);
  const money = (m: bigint | null) => (m === null ? "" : fromMinor(m, h.currency_code));
  return (
    <>
      <PageHeader title={t("nav.household")} />
      <HouseholdForm
        canEdit={ctx.member.role === "admin"}
        currencyLocked={(data?.length ?? 0) > 0}
        initial={{
          name: h.name,
          countryCode: h.country_code,
          currencyCode: h.currency_code,
          timezone: h.timezone,
          locale: h.locale,
          fyStartMonth: h.fy_start_month,
          weekStart: h.week_start,
          cycleStartDay: h.cycle_start_day,
          goldUnit: s.gold_unit,
          goldRate22k: money(s.gold_rate_22k_minor_per_g),
          goldRate24k: money(s.gold_rate_24k_minor_per_g),
          visibility: s.personal_spend_visibility,
          noteAbove: money(s.require_note_above_minor),
          reminderTime: toTimeInput(s.default_reminder_time),
        }}
      />
    </>
  );
}
