import {
  type AssetInput,
  type AssetPatch,
  addManagedMember,
  adjustBalanceCheck,
  type CategoryInput,
  type CategoryPatch,
  cancelHouseholdDeletion,
  createAsset,
  createCategory,
  createInvite,
  createWallet,
  deleteAsset,
  getMyContext,
  type HouseholdPatch,
  type HouseholdSettingsPatch,
  listCategories,
  listMembers,
  listWallets,
  type MemberPatch,
  type MemberPreferencesPatch,
  type MyContext,
  recordBalanceCheck,
  requestHouseholdDeletion,
  updateAsset,
  updateCategory,
  updateGoldRate,
  updateHousehold,
  updateHouseholdSettings,
  updateMember,
  updateMyPreferences,
  updateWallet,
  type WalletInput,
  type WalletPatch,
  walletBalances,
} from "@home-money/backend/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { planKeys } from "../data/report-hooks";
import { moveCategory } from "./categories-order";
import { api } from "./client";

export const KEYS = {
  context: ["my-context"] as const,
  members: ["settings", "members"] as const,
  wallets: ["settings", "wallets"] as const,
  balances: ["settings", "wallet-balances"] as const,
  categories: ["settings", "categories"] as const,
  hasTransactions: ["settings", "has-transactions"] as const,
};

/** My household, settings, member row and preferences. Shared key: mutations below keep it fresh. */
export function useMyContext() {
  return useQuery({ queryKey: KEYS.context, queryFn: () => getMyContext(api()) });
}

export function useIsAdmin(): { isAdmin: boolean; loading: boolean; context: MyContext | null } {
  const q = useMyContext();
  const context = q.data ?? null;
  return { isAdmin: context?.member.role === "admin", loading: q.isPending, context };
}

// --- preferences (optimistic) -------------------------------------------------------------

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: MemberPreferencesPatch) => {
      const ctx = qc.getQueryData<MyContext | null>(KEYS.context);
      if (!ctx) throw new Error("context not loaded");
      return updateMyPreferences(api(), ctx.member.id, patch);
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: KEYS.context });
      const previous = qc.getQueryData<MyContext | null>(KEYS.context);
      if (previous?.preferences) {
        const next: MyContext = {
          ...previous,
          preferences: { ...previous.preferences, ...patch },
        };
        qc.setQueryData(KEYS.context, next);
      }
      return { previous };
    },
    onError: (_e, _p, ctx) => {
      if (ctx?.previous) qc.setQueryData(KEYS.context, ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.context }),
  });
}

// --- household ----------------------------------------------------------------------------

export function useUpdateHousehold() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: HouseholdPatch }) =>
      updateHousehold(api(), id, patch),
    onSuccess: (household) => {
      qc.setQueryData<MyContext | null>(KEYS.context, (c) => (c ? { ...c, household } : c));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.context }),
  });
}

export function useUpdateHouseholdSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: HouseholdSettingsPatch }) =>
      updateHouseholdSettings(api(), id, patch),
    onSuccess: (settings) => {
      qc.setQueryData<MyContext | null>(KEYS.context, (c) => (c ? { ...c, settings } : c));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.context }),
  });
}

/** Currency is locked once any (non-deleted) transaction exists. */
export function useHasTransactions() {
  return useQuery({
    queryKey: KEYS.hasTransactions,
    queryFn: async () => {
      const { count, error } = await api()
        .from("transactions")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
  });
}

// --- members ------------------------------------------------------------------------------

export function useMembers() {
  return useQuery({ queryKey: KEYS.members, queryFn: () => listMembers(api()) });
}

export function useUpdateMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: MemberPatch }) =>
      updateMember(api(), id, patch),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEYS.members });
      qc.invalidateQueries({ queryKey: KEYS.context });
    },
  });
}

export function useAddManagedMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => addManagedMember(api(), name),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.members }),
  });
}

export function useCreateInvite() {
  return useMutation({ mutationFn: () => createInvite(api()) });
}

// --- wallets ------------------------------------------------------------------------------

export function useWallets() {
  return useQuery({
    queryKey: KEYS.wallets,
    queryFn: () => listWallets(api(), { includeArchived: false }),
  });
}

export function useWalletBalances() {
  return useQuery({ queryKey: KEYS.balances, queryFn: () => walletBalances(api()) });
}

function invalidateWallets(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: KEYS.wallets });
  qc.invalidateQueries({ queryKey: KEYS.balances });
}

export function useCreateWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: WalletInput) => createWallet(api(), input),
    onSettled: () => invalidateWallets(qc),
  });
}

export function useUpdateWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: WalletPatch }) =>
      updateWallet(api(), id, patch),
    onSettled: () => invalidateWallets(qc),
  });
}

// --- categories ---------------------------------------------------------------------------

export function useCategories() {
  return useQuery({
    queryKey: KEYS.categories,
    queryFn: () => listCategories(api(), { includeArchived: true }),
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CategoryInput) => createCategory(api(), input),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.categories }),
  });
}

export function useUpdateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: CategoryPatch }) =>
      updateCategory(api(), id, patch),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.categories }),
  });
}

/** Swap a category with its neighbour; `list` is one kind, in display order. */
export function useMoveCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      list: { id: string; sortOrder: number }[];
      id: string;
      direction: "up" | "down";
    }) => {
      const updates = moveCategory(args.list, args.id, args.direction);
      await Promise.all(
        updates.map((u) => updateCategory(api(), u.id, { sortOrder: u.sortOrder })),
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.categories }),
  });
}

// --- assets, gold rate, balance checks ----------------------------------------------------

function invalidateAssets(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: planKeys.assets });
  qc.invalidateQueries({ queryKey: planKeys.netWorth });
}

export function useCreateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AssetInput) => createAsset(api(), input),
    onSettled: () => invalidateAssets(qc),
  });
}

export function useUpdateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: AssetPatch }) => updateAsset(api(), id, patch),
    onSettled: () => invalidateAssets(qc),
  });
}

export function useDeleteAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAsset(api(), id),
    onSettled: () => invalidateAssets(qc),
  });
}

/** Admin: store 22K / 24K rates and revalue every gold asset. */
export function useUpdateGoldRate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rates: { rate22kMinorPerG?: bigint; rate24kMinorPerG?: bigint }) =>
      updateGoldRate(api(), rates),
    onSettled: () => {
      invalidateAssets(qc);
      qc.invalidateQueries({ queryKey: KEYS.context });
    },
  });
}

export function useRecordBalanceCheck() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { walletId: string; checkedOn: string; actualMinor: bigint }) =>
      recordBalanceCheck(api(), input),
    onSettled: () => qc.invalidateQueries({ queryKey: planKeys.balanceChecks }),
  });
}

/** Books the gap as an "Unlogged spend" expense: refresh checks, balances and every report. */
export function useAdjustBalanceCheck() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (checkId: string) => adjustBalanceCheck(api(), checkId),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: planKeys.balanceChecks });
      qc.invalidateQueries({ queryKey: KEYS.balances });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

/** Admin: type the household name to schedule deletion (purged after 7 days). */
export function useRequestHouseholdDeletion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (confirmName: string) => requestHouseholdDeletion(api(), confirmName),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.context }),
  });
}

export function useCancelHouseholdDeletion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => cancelHouseholdDeletion(api()),
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.context }),
  });
}
