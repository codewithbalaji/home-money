import {
  type DebtPaymentInput,
  type MarkBillPaidOptions,
  markBillPaid,
  recordDebtPayment,
} from "@home-money/backend/api";
import type { HomeMoneyClient } from "@home-money/backend/supabase";
import NetInfo from "@react-native-community/netinfo";
import {
  MutationObserver,
  onlineManager,
  type QueryClient,
  useMutationState,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { isNetworkError } from "../data/mappers";
import { txKeys } from "../data/optimistic";
import { planKeys } from "../plan/keys";
import { createApiQuickAddSource } from "../quick-add/api-source";
import type { QuickAddInput, QuickAddSource } from "../quick-add/types";
import { DEFAULT_ME } from "../settings-map";
import { getSupabase } from "../supabase";
import { OFFLINE, OFFLINE_SCOPE, type OfflineKey } from "./keys";

// --- variables of each queued mutation (JSON + bigint safe: the persister tags bigint) ---------

export interface CreateVars {
  /** Client-generated uuid, also the optimistic row's id. */
  id: string;
  input: QuickAddInput;
}
export interface UpdateVars {
  id: string;
  input: QuickAddInput;
}
export interface IdVars {
  id: string;
}
export interface MarkPaidVars {
  billId: string;
  opts: MarkBillPaidOptions;
}

// --- network state -------------------------------------------------------------------------

/** Feed TanStack's `onlineManager` from NetInfo. Returns the unsubscribe. Call once at startup. */
export function setupOnlineManager(): () => void {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((s) =>
      setOnline(s.isConnected !== false && s.isInternetReachable !== false),
    ),
  );
  return () => {};
}

export const isOffline = () => !onlineManager.isOnline();

export function useIsOnline(): boolean {
  const [online, setOnline] = useState(onlineManager.isOnline());
  useEffect(() => onlineManager.subscribe(setOnline), []);
  return online;
}

// --- defaults so persisted (paused) mutations can resume after an app restart ----------------

export interface OfflineDeps {
  source: () => QuickAddSource;
  client: () => HomeMoneyClient;
}

const realDeps: OfflineDeps = {
  client: () => getSupabase(),
  source: () => createApiQuickAddSource(getSupabase(), DEFAULT_ME),
};

/** Everything a queued write changes: lists/totals, wallet balances, plan figures. */
export function invalidateAfterWrite(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: txKeys.all }),
    qc.invalidateQueries({ queryKey: planKeys.all }),
    qc.invalidateQueries({ queryKey: ["upcoming-bills"] }),
    qc.invalidateQueries({ queryKey: ["settings", "wallet-balances"] }),
  ]);
}

/** Retry only network blips (a business error would fail the same way again). */
const retry = (count: number, error: unknown) => isNetworkError(error) && count < 3;

/**
 * `mutationFn` per key. A mutation restored from storage has no hook around it, so the function and
 * the cache refresh live here; hooks add only the optimistic edit on top.
 */
export function registerOfflineDefaults(qc: QueryClient, deps: OfflineDeps = realDeps) {
  const base = {
    scope: OFFLINE_SCOPE,
    retry,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    onSettled: () => invalidateAfterWrite(qc),
  };
  qc.setMutationDefaults(OFFLINE.create, {
    ...base,
    mutationFn: (v: CreateVars) => deps.source().save(v.input, v.id),
  });
  qc.setMutationDefaults(OFFLINE.update, {
    ...base,
    mutationFn: (v: UpdateVars) => deps.source().update(v.id, v.input),
  });
  qc.setMutationDefaults(OFFLINE.remove, {
    ...base,
    mutationFn: (v: IdVars) => deps.source().remove(v.id),
  });
  qc.setMutationDefaults(OFFLINE.restore, {
    ...base,
    mutationFn: (v: IdVars) => deps.source().restore(v.id),
  });
  qc.setMutationDefaults(OFFLINE.markPaid, {
    ...base,
    mutationFn: (v: MarkPaidVars) => markBillPaid(deps.client(), v.billId, v.opts),
  });
  qc.setMutationDefaults(OFFLINE.recordPayment, {
    ...base,
    mutationFn: (v: DebtPaymentInput) => recordDebtPayment(deps.client(), v),
  });
}

// --- queue observation -------------------------------------------------------------------------

/** The slice of a TanStack `Mutation` used here (its generics are invariant, so keep it structural). */
interface QueueMutation {
  options: { mutationKey?: readonly unknown[] };
  state: { status: string; isPaused: boolean; variables: unknown };
}

const isQueueMutation = (m: QueueMutation) => m.options.mutationKey?.[0] === "offline";
/** Waiting for the network (or for an earlier queued write): what the pending badge shows. */
const isWaiting = (m: QueueMutation) =>
  isQueueMutation(m) && m.state.status === "pending" && m.state.isPaused;

/** Ids of transactions whose create/edit has not reached the server yet. */
export function useQueuedTransactionIds(): Set<string> {
  const vars = useMutationState({
    filters: { predicate: (m) => isWaiting(m) },
    select: (m) => ({ key: m.options.mutationKey, vars: m.state.variables as { id?: string } }),
  });
  const ids = new Set<string>();
  for (const v of vars) {
    const k = v.key?.[1];
    if ((k === "tx-create" || k === "tx-update") && v.vars?.id) ids.add(v.vars.id);
  }
  return ids;
}

/** Number of writes waiting to sync (the offline banner). */
export function useQueuedCount(): number {
  return useMutationState({ filters: { predicate: (m) => isWaiting(m) } }).length;
}

// --- failure reporting (resume fails with a business error -> toast with Retry) --------------------

export interface QueueFailure {
  key: OfflineKey;
  variables: unknown;
  error: unknown;
}
type Listener = (f: QueueFailure) => void;
const listeners = new Set<Listener>();
export const onQueueFailure = (l: Listener) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const waited = new WeakSet<object>();

/** Mutations that were paused (or restored from storage) at some point: only those report here. */
export function markQueued(m: QueueMutation) {
  if (isQueueMutation(m)) waited.add(m);
}

/** MutationCache `onError`: a queued write that the server rejected on replay. */
export function reportQueueFailure(error: unknown, mutation: QueueMutation) {
  if (!waited.has(mutation) || isNetworkError(error)) return;
  for (const l of listeners) {
    l({
      key: mutation.options.mutationKey as unknown as OfflineKey,
      variables: mutation.state.variables,
      error,
    });
  }
}

/** Re-submit a failed queued write (a fresh mutation with the same key and variables). */
export function retryQueued(qc: QueryClient, failure: QueueFailure) {
  return new MutationObserver<unknown, unknown, unknown>(qc, {
    mutationKey: failure.key,
  }).mutate(failure.variables);
}
