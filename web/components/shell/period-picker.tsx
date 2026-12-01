"use client";

import { todayIn } from "@home-money/backend/dates";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQueryState } from "nuqs";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { periodLabel, periodParam, resolvePeriod } from "@/lib/period";
import { filterParsers } from "@/lib/search-params";
import { useSettings } from "@/lib/settings";

export interface PeriodPickerProps {
  /** Household cycle day (1-28). Defaults to the member's resolved settings. */
  cycleStartDay?: number;
}

/** Month / salary-cycle selector with prev/next. State lives in `?period=YYYY-MM-DD` (cycle start). */
export function PeriodPicker({ cycleStartDay }: PeriodPickerProps) {
  const t = useTranslations("webShell");
  const { prefs, date } = useSettings();
  const day = cycleStartDay ?? prefs.cycle_start_day;
  const [param, setParam] = useQueryState(
    "period",
    filterParsers.period.withOptions({ shallow: false }),
  );
  const today = useMemo(() => todayIn(prefs.timezone), [prefs.timezone]);
  const period = resolvePeriod({ param, today, cycleStartDay: day });
  const label = periodLabel(period.range, day, date);

  return (
    <fieldset aria-label={t("periodPicker")} className="m-0 flex items-center gap-1 border-0 p-0">
      <Button
        variant="outline"
        size="icon"
        aria-label={t("previousPeriod")}
        onClick={() => setParam(periodParam(period.prev, today, day))}
      >
        <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
      </Button>
      <span
        className="min-w-28 px-2 text-center text-small font-medium tabular-nums"
        aria-live="polite"
      >
        {label}
      </span>
      <Button
        variant="outline"
        size="icon"
        aria-label={t("nextPeriod")}
        disabled={!period.next}
        onClick={() => period.next && setParam(periodParam(period.next, today, day))}
      >
        <ChevronRight className="size-5" strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </fieldset>
  );
}
