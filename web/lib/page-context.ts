import "server-only";

import { listMembers, type MemberRecord } from "@home-money/backend/api";
import {
  addDays,
  cycleRange,
  type DateRange,
  type IsoDate,
  todayIn,
} from "@home-money/backend/dates";
import { redirect } from "next/navigation";
import { cache } from "react";

import { resolvePeriod } from "@/lib/period";
import { prefsFromContext } from "@/lib/prefs";
import { loadTxnFilters } from "@/lib/search-params";
import { getAppContext, getSupabase } from "@/lib/session";

export const getMembers = cache(async (): Promise<MemberRecord[]> => {
  return listMembers(await getSupabase());
});

export interface PageContext {
  today: IsoDate;
  cycleStartDay: number;
  range: DateRange;
  prevRange: DateRange;
  /** Selected member id or undefined for everyone. */
  memberId: string | undefined;
  /** Raw transaction filters from the URL (category, wallet, kind, q). */
  params: {
    category: string | null;
    wallet: string | null;
    kind: "income" | "expense" | "transfer" | null;
    q: string | null;
  };
  currency: string;
  timezone: string;
}

/** Period + member from the URL, using the household cycle day and timezone. */
export async function loadPageContext(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<PageContext> {
  const [params, app] = await Promise.all([loadTxnFilters(searchParams), getAppContext()]);
  const { period, member } = params;
  if (!app.user) redirect("/login");
  if (!app.my) redirect("/onboarding");
  const prefs = prefsFromContext(app.my);
  const today = todayIn(prefs.timezone);
  const p = resolvePeriod({ param: period, today, cycleStartDay: prefs.cycle_start_day });
  return {
    today,
    cycleStartDay: prefs.cycle_start_day,
    range: p.range,
    prevRange: cycleRange(addDays(p.range.start, -1), prefs.cycle_start_day),
    memberId: member ?? undefined,
    params: { category: params.category, wallet: params.wallet, kind: params.kind, q: params.q },
    currency: prefs.currency,
    timezone: prefs.timezone,
  };
}
