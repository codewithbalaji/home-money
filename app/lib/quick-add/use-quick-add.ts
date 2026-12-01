import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { applyEdit, restore, snapshot, txKeys } from "../data/optimistic";
import { OFFLINE } from "../offline/keys";
import type { CreateVars, IdVars, UpdateVars } from "../offline/queue";
import { useSettings } from "../settings";
import type { TransactionItem } from "../types";
import { useQuickAddSource } from "./source";
import type { QuickAddData, QuickAddInput, QuickAddSource } from "./types";

export const quickAddKey = ["quick-add", "data"] as const;

/** A list row for an input, built from the cached reference data (for optimistic inserts). */
export function itemFromInput(
  id: string,
  input: QuickAddInput,
  data: QuickAddData | undefined,
): TransactionItem {
  const transfer = input.kind === "transfer";
  const wallet = (wid: string | null) => data?.wallets.find((w) => w.id === wid)?.name ?? "";
  return {
    id,
    kind: input.kind,
    amountMinor: input.amountMinor,
    category: transfer ? null : (data?.categories.find((c) => c.id === input.categoryId) ?? null),
    note: input.note,
    memberName: data?.members.find((m) => m.id === input.memberId)?.name ?? "",
    walletLabel: transfer
      ? `${wallet(input.fromWalletId)} → ${wallet(input.toWalletId)}`
      : wallet(input.walletId),
    occurredOn: input.occurredOn,
    memberId: input.memberId,
  };
}

/**
 * Quick Add / edit data + mutations. Reference data comes from the persisted cache (instant open).
 * Add, edit and delete are optimistic: cached lists and totals change at once and roll back (with
 * the caller's toast) when the server rejects.
 */
export function useQuickAdd(sourceOverride?: QuickAddSource) {
  const real = useQuickAddSource();
  const source = sourceOverride ?? real;
  const { me } = useSettings();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: quickAddKey,
    queryFn: () => source.load(),
    staleTime: 5 * 60_000,
  });

  const optimistic = async (edit: Parameters<typeof applyEdit>[1]) => {
    await qc.cancelQueries({ queryKey: txKeys.all });
    const snap = snapshot(qc);
    applyEdit(qc, edit);
    return snap;
  };

  const withMethod = (input: QuickAddInput): QuickAddInput => ({
    ...input,
    paymentMethod: input.paymentMethod ?? me.paymentMethod,
  });

  const save = useMutation({
    mutationKey: OFFLINE.create,
    mutationFn: (v: CreateVars) => source.save(v.input, v.id),
    onMutate: async (v) => {
      const item = itemFromInput(v.id, v.input, query.data);
      return { snap: await optimistic({ type: "add", item }) };
    },
    onError: (_e, _v, ctx) => ctx && restore(qc, ctx.snap),
  });

  const update = useMutation({
    mutationKey: OFFLINE.update,
    mutationFn: (v: UpdateVars & { before: TransactionItem }) => source.update(v.id, v.input),
    onMutate: async (v) => ({
      snap: await optimistic({
        type: "replace",
        before: v.before,
        item: itemFromInput(v.id, v.input, query.data),
      }),
    }),
    onError: (_e, _v, ctx) => ctx && restore(qc, ctx.snap),
  });

  /** Soft delete (also the Undo of an add). Pass the row so lists/totals can be patched. */
  const remove = useMutation({
    mutationKey: OFFLINE.remove,
    mutationFn: (v: IdVars & { item?: TransactionItem }) => source.remove(v.id),
    onMutate: async (v) => ({
      snap: v.item ? await optimistic({ type: "remove", item: v.item }) : snapshot(qc),
    }),
    onError: (_e, _v, ctx) => ctx && restore(qc, ctx.snap),
  });

  const restoreTx = useMutation({
    mutationKey: OFFLINE.restore,
    mutationFn: (v: IdVars) => source.restore(v.id),
  });

  /**
   * Queue a new entry. The id is generated here, so the optimistic row, the queued write and the
   * server row are one and the same (a replay after a lost reply cannot duplicate it).
   */
  const create = (input: QuickAddInput) => {
    const id = Crypto.randomUUID();
    return { id, done: save.mutateAsync({ id, input: withMethod(input) }) };
  };

  return {
    data: query.data,
    isLoading: query.isPending,
    /** `{ id, done }`: `done` resolves when synced (never, while offline); `id` is usable at once. */
    create,
    update: (v: { id: string; input: QuickAddInput; before: TransactionItem }) =>
      update.mutateAsync({ ...v, input: withMethod(v.input) }),
    remove: remove.mutateAsync,
    restore: (id: string) => restoreTx.mutateAsync({ id }),
    source,
  };
}
