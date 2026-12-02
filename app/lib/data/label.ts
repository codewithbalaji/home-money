import type { DateRange } from "@home-money/backend/dates";
import type { TFunction } from "i18next";
import { cycleMonth } from "./period";

/** "Dec 2026" for a cycle, or just "Dec" with `short`. */
export function monthName(t: TFunction, range: DateRange): string {
  return t(`mobileMonths.m${cycleMonth(range).month}`);
}

export function cycleLabel(t: TFunction, range: DateRange): string {
  return t("mobileMonths.label", { month: monthName(t, range), year: cycleMonth(range).year });
}
