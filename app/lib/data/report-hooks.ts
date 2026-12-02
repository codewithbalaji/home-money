import {
  type AssetRecord,
  type BalanceCheckGap,
  balanceCheckGaps,
  type CashflowMonth,
  cashflowSeries,
  type IncomeBySourceRow,
  incomeBySource,
  listAssets,
  type NetWorthPoint,
  netWorthSeries,
  type UpcomingItem,
  upcomingBills,
} from "@home-money/backend/api";
import { useQuery } from "@tanstack/react-query";
import { api } from "../settings-screens/client";
import { txKeys } from "./optimistic";

const memberIds = (member: string) => (member === "all" ? {} : { memberIds: [member] });

/** Last cycles in vs out (cycle day = the household's). Under "transactions" so edits refresh it. */
export function useCashflow(range: { from: string; to: string }, member: string) {
  return useQuery<CashflowMonth[]>({
    queryKey: [...txKeys.all, "cashflow", range.from, range.to, member],
    queryFn: () => cashflowSeries(api(), { ...range, ...memberIds(member) }),
  });
}

export function useIncomeBySource(range: { from: string; to: string }, member: string) {
  return useQuery<IncomeBySourceRow[]>({
    queryKey: [...txKeys.all, "income-by-source", range.from, range.to, member],
    queryFn: () => incomeBySource(api(), { ...range, ...memberIds(member) }),
  });
}

export const planKeys = {
  upcoming: (days: number) => ["upcoming-bills", days] as const,
  netWorth: ["net-worth"] as const,
  assets: ["assets"] as const,
  balanceChecks: ["balance-checks"] as const,
};

/** Bills / debt dates due within `days` (Home shows the first 3). */
export function useUpcoming(days = 7) {
  return useQuery<UpcomingItem[]>({
    queryKey: planKeys.upcoming(days),
    queryFn: () => upcomingBills(api(), days),
  });
}

export function useNetWorth(range: { from: string; to: string }) {
  return useQuery<NetWorthPoint[]>({
    queryKey: [...planKeys.netWorth, range.from, range.to],
    queryFn: () => netWorthSeries(api(), range),
  });
}

export function useAssets() {
  return useQuery<AssetRecord[]>({
    queryKey: planKeys.assets,
    queryFn: () => listAssets(api()),
  });
}

export function useBalanceChecks(range: { from: string; to: string }) {
  return useQuery<BalanceCheckGap[]>({
    queryKey: [...planKeys.balanceChecks, range.from, range.to],
    queryFn: () => balanceCheckGaps(api(), range),
  });
}
