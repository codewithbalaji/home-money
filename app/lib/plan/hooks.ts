import {
  type BillInput,
  type BillRecord,
  type BudgetVsActual,
  budgetVsActual,
  createBill,
  createDebt,
  createGoal,
  type DebtInput,
  type DebtPatch,
  type DebtPayment,
  type DebtPaymentInput,
  type DebtProgress,
  type DebtRecord,
  debtOutstandingSeries,
  debtProgress,
  deleteBill,
  deleteBudget,
  deleteGoal,
  type GoalInput,
  type GoalProgress,
  getDebt,
  goalProgress,
  listAssets,
  listBills,
  listBudgets,
  listCategories,
  listDebtPayments,
  listMembers,
  listWallets,
  type MarkBillPaidOptions,
  type MarkBillPaidResult,
  markBillPaid,
  recordDebtPayment,
  type UpcomingItem,
  upcomingBills,
  updateBill,
  updateDebt,
  updateGoal,
  upsertBudget,
} from "@home-money/backend/api";
import { addMonths, parseIsoDate, toIsoDate } from "@home-money/backend/dates";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { txKeys } from "../data/optimistic";
import { OFFLINE } from "../offline/keys";
import { useSettings } from "../settings";
import { getSupabase } from "../supabase";
import { budgetMonth } from "./budget";
import { currentCycleFor } from "./cycle";
import { planKeys } from "./keys";

export { planKeys } from "./keys";

const db = () => getSupabase();

export const useDebts = () =>
  useQuery<DebtProgress[]>({ queryKey: planKeys.debts, queryFn: () => debtProgress(db()) });

export const useDebt = (id: string) =>
  useQuery<DebtRecord>({ queryKey: planKeys.debt(id), queryFn: () => getDebt(db(), id) });

export const useDebtPayments = (id: string) =>
  useQuery<DebtPayment[]>({
    queryKey: planKeys.payments(id),
    queryFn: () => listDebtPayments(db(), id),
  });

/** Month-end outstanding of one debt over the last 12 months (or since it started). */
export function useOutstandingSeries(debtId: string, startOn: string | undefined, today: string) {
  const { y, m } = parseIsoDate(addMonths(today, -11));
  const floor = toIsoDate(y, m, 1);
  const from = startOn && startOn > floor ? `${startOn.slice(0, 7)}-01` : floor;
  return useQuery({
    queryKey: planKeys.series(debtId, from, today),
    enabled: !!startOn,
    queryFn: async () =>
      (await debtOutstandingSeries(db(), { from, to: today })).filter((p) => p.debtId === debtId),
  });
}

export const useBills = () =>
  useQuery<BillRecord[]>({
    queryKey: planKeys.bills,
    queryFn: () => listBills(db(), { includeInactive: true }),
  });

export const useUpcoming = (days: number) =>
  useQuery<UpcomingItem[]>({
    queryKey: planKeys.upcoming(days),
    queryFn: () => upcomingBills(db(), days),
  });

export const useGoals = () =>
  useQuery<GoalProgress[]>({ queryKey: planKeys.goals, queryFn: () => goalProgress(db()) });

/** This cycle's budgets vs actuals, plus the budget month used when saving a limit. */
export function useBudgets(today: string) {
  const { prefs } = useSettings();
  const cycle = currentCycleFor(today, prefs.cycle_start_day);
  const month = budgetMonth(cycle);
  const q = useQuery<BudgetVsActual[]>({
    queryKey: planKeys.budgets(cycle.start, cycle.end),
    queryFn: () => budgetVsActual(db(), { from: cycle.start, to: cycle.end }),
  });
  const rows = useQuery({
    queryKey: planKeys.budgetRows(month),
    queryFn: () => listBudgets(db(), month),
  });
  return { ...q, cycle, month, records: rows.data };
}

export interface PlanRef {
  expenseCategories: { id: string; name: string; icon: string; groupKey: string }[];
  wallets: { id: string; label: string }[];
  assets: { id: string; name: string }[];
}

/** Pickers' reference data (categories, wallets with owner, assets), one cached query. */
export function usePlanRef() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: planKeys.ref,
    queryFn: async () => {
      const [categories, wallets, members, assets] = await Promise.all([
        listCategories(db()),
        listWallets(db()),
        listMembers(db()),
        listAssets(db()),
      ]);
      return { categories, wallets, members, assets };
    },
  });
  const data = useMemo<PlanRef>(() => {
    const d = q.data;
    const owners = new Map((d?.members ?? []).map((m) => [m.id, m.displayName]));
    return {
      expenseCategories: (d?.categories ?? [])
        .filter((c) => c.kind === "expense")
        .map((c) => ({ id: c.id, name: c.name, icon: c.icon, groupKey: c.groupKey })),
      wallets: (d?.wallets ?? []).map((w) => ({
        id: w.id,
        label: t("mobile.wallet.label", {
          owner: (w.memberId && owners.get(w.memberId)) || t("mobilePlan.shared"),
          name: w.name,
        }),
      })),
      assets: (d?.assets ?? []).map((a) => ({ id: a.id, name: a.name })),
    };
  }, [q.data, t]);
  return { ...q, data };
}

/** Expense creating mutations also move totals, wallet balances and debt figures. */
function useInvalidate(withMoney: boolean) {
  const qc = useQueryClient();
  return async () => {
    const jobs = [qc.invalidateQueries({ queryKey: planKeys.all })];
    if (withMoney) {
      jobs.push(qc.invalidateQueries({ queryKey: txKeys.all }));
      jobs.push(qc.invalidateQueries({ queryKey: ["settings", "wallet-balances"] }));
    }
    await Promise.all(jobs);
  };
}

export function useMarkBillPaid() {
  const invalidate = useInvalidate(true);
  return useMutation<MarkBillPaidResult, Error, { billId: string; opts: MarkBillPaidOptions }>({
    mutationKey: OFFLINE.markPaid,
    mutationFn: ({ billId, opts }) => markBillPaid(db(), billId, opts),
    onSuccess: invalidate,
  });
}

export function useRecordPayment() {
  const invalidate = useInvalidate(true);
  return useMutation<string, Error, DebtPaymentInput>({
    mutationKey: OFFLINE.recordPayment,
    mutationFn: (input) => recordDebtPayment(db(), input),
    onSuccess: invalidate,
  });
}

export function useSaveDebt() {
  const invalidate = useInvalidate(false);
  return useMutation<DebtRecord, Error, { id?: string; input: DebtInput; patch?: DebtPatch }>({
    mutationFn: ({ id, input, patch }) =>
      id ? updateDebt(db(), id, patch ?? input) : createDebt(db(), input),
    onSuccess: invalidate,
  });
}

export function useSaveBill() {
  const invalidate = useInvalidate(false);
  return useMutation<BillRecord, Error, { id?: string; input: BillInput }>({
    mutationFn: ({ id, input }) => (id ? updateBill(db(), id, input) : createBill(db(), input)),
    onSuccess: invalidate,
  });
}

export function useDeleteBill() {
  const invalidate = useInvalidate(false);
  return useMutation<void, Error, string>({
    mutationFn: (id) => deleteBill(db(), id),
    onSuccess: invalidate,
  });
}

export function useSaveGoal() {
  const invalidate = useInvalidate(false);
  return useMutation<
    unknown,
    Error,
    { id?: string; input: Partial<GoalInput> & { name?: string } }
  >({
    mutationFn: ({ id, input }) =>
      id ? updateGoal(db(), id, input) : createGoal(db(), input as GoalInput),
    onSuccess: invalidate,
  });
}

export function useDeleteGoal() {
  const invalidate = useInvalidate(false);
  return useMutation<void, Error, string>({
    mutationFn: (id) => deleteGoal(db(), id),
    onSuccess: invalidate,
  });
}

export function useSetBudget() {
  const invalidate = useInvalidate(false);
  return useMutation<unknown, Error, { categoryId: string; month: string; limitMinor: bigint }>({
    mutationFn: (input) => upsertBudget(db(), input),
    onSuccess: invalidate,
  });
}

export function useRemoveBudget() {
  const invalidate = useInvalidate(false);
  return useMutation<void, Error, string>({
    mutationFn: (id) => deleteBudget(db(), id),
    onSuccess: invalidate,
  });
}
