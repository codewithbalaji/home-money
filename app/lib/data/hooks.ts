import {
  type CategoryTotal,
  categoryBreakdown,
  listTransactions,
  type PeriodSummary,
  periodSummary,
  type TransactionFilters,
} from "@home-money/backend/api";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { getSupabase } from "../supabase";
import type { TransactionItem } from "../types";
import { toTransactionItem } from "./mappers";
import { type HistoryPage, txKeys } from "./optimistic";

export type Scope = "me" | "all";

/** `all` or my member id: the cache-key / filter form of the Me / Family toggle. */
export const scopeKey = (scope: Scope, memberId: string | null) =>
  scope === "me" && memberId ? memberId : "all";

const memberFilter = (scope: string): Pick<TransactionFilters, "memberIds"> =>
  scope === "all" ? {} : { memberIds: [scope] };

/** Income / expense / net for a date range (transfers excluded by the RPC). */
export function useSummary(range: { start: string; end: string }, scope = "all") {
  return useQuery<PeriodSummary>({
    queryKey: txKeys.summary(range.start, range.end, scope),
    queryFn: () =>
      periodSummary(getSupabase(), {
        from: range.start,
        to: range.end,
        ...(scope === "all" ? {} : { memberIds: [scope] }),
      }),
  });
}

/** Category totals for a range; `member` = "all" or a member id (Report's member chips). */
export function useBreakdown(range: { start: string; end: string }, member = "all") {
  return useQuery<CategoryTotal[]>({
    queryKey: txKeys.breakdown(range.start, range.end, member),
    queryFn: () =>
      categoryBreakdown(getSupabase(), {
        from: range.start,
        to: range.end,
        ...(member === "all" ? {} : { memberIds: [member] }),
      }),
  });
}

/** One day's transactions (Home "Today"). */
export function useDayTransactions(date: string, scope: string) {
  return useQuery<TransactionItem[]>({
    queryKey: txKeys.today(date, scope),
    queryFn: async () => {
      const page = await listTransactions(getSupabase(), {
        from: date,
        to: date,
        ...memberFilter(scope),
      });
      return page.items.map(toTransactionItem);
    },
  });
}

/** Full history, newest first, keyset-paginated (50 per page). */
export function useHistory(scope: string, categoryId: string, q = "") {
  return useInfiniteQuery({
    queryKey: txKeys.history(scope, categoryId, q),
    initialPageParam: null as HistoryPage["nextCursor"],
    queryFn: async ({ pageParam }): Promise<HistoryPage> => {
      const page = await listTransactions(
        getSupabase(),
        {
          ...memberFilter(scope),
          ...(categoryId === "all" ? {} : { categoryIds: [categoryId] }),
          ...(q ? { q } : {}),
        },
        pageParam,
      );
      return { items: page.items.map(toTransactionItem), nextCursor: page.nextCursor };
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}
