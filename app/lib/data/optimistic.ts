import type { PeriodSummary } from "@home-money/backend/api";
import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";
import type { TransactionItem } from "../types";

/** Query keys. Everything lives under ["transactions"] so one invalidate refreshes it all. */
export const txKeys = {
  all: ["transactions"] as const,
  today: (date: string, scope: string) => ["transactions", "today", date, scope] as const,
  /** `q` = note search text ("" = none); searched lists never take optimistic inserts. */
  history: (scope: string, categoryId: string, q = "") =>
    ["transactions", "history", scope, categoryId, q] as const,
  /** `scope` = "all" or a member id (Home's Me / Family toggle). */
  summary: (from: string, to: string, scope = "all") =>
    ["transactions", "summary", from, to, scope] as const,
  breakdown: (from: string, to: string, member = "all") =>
    ["transactions", "breakdown", from, to, member] as const,
  detail: (id: string) => ["transactions", "detail", id] as const,
};

export interface HistoryPage {
  items: TransactionItem[];
  nextCursor: { occurredOn: string; id: string } | null;
}

export type Edit =
  | { type: "add"; item: TransactionItem }
  | { type: "remove"; item: TransactionItem }
  | { type: "replace"; before: TransactionItem; item: TransactionItem };

export type Snapshot = [QueryKey, unknown][];

/** Newest day first; the new row goes first within its day. */
function insertSorted(items: TransactionItem[], item: TransactionItem): TransactionItem[] {
  const at = items.findIndex((x) => x.occurredOn <= item.occurredOn);
  const next = items.slice();
  next.splice(at === -1 ? items.length : at, 0, item);
  return next;
}

function summaryDelta(s: PeriodSummary, item: TransactionItem, sign: 1n | -1n): PeriodSummary {
  const a = item.amountMinor * sign;
  if (item.kind === "income") {
    return {
      ...s,
      incomeMinor: s.incomeMinor + a,
      netMinor: s.netMinor + a,
      txnCount: s.txnCount + Number(sign),
    };
  }
  if (item.kind === "expense") {
    return {
      ...s,
      expenseMinor: s.expenseMinor + a,
      netMinor: s.netMinor - a,
      txnCount: s.txnCount + Number(sign),
    };
  }
  return {
    ...s,
    transfersMinor: s.transfersMinor + a,
    transferCount: s.transferCount + Number(sign),
  };
}

function matchesScope(scope: string, item: TransactionItem): boolean {
  return scope === "all" || item.memberId === scope;
}

function patchList(items: TransactionItem[], edit: Edit, accepts: (i: TransactionItem) => boolean) {
  let next = items;
  const drop = edit.type === "remove" ? edit.item : edit.type === "replace" ? edit.before : null;
  if (drop) next = next.filter((x) => x.id !== drop.id);
  const add = edit.type === "add" || edit.type === "replace" ? edit.item : null;
  if (add && accepts(add)) next = insertSorted(next, add);
  return next;
}

/** Copy every cached transactions query so a failed mutation can put it all back. */
export function snapshot(qc: QueryClient): Snapshot {
  return qc.getQueriesData({ queryKey: txKeys.all });
}

export function restore(qc: QueryClient, snap: Snapshot) {
  for (const [key, data] of snap) qc.setQueryData(key, data);
}

/**
 * Apply an add/remove/replace to every cached list and summary that it affects, so Home, History
 * and totals update the instant the user saves (before the network answers).
 */
export function applyEdit(qc: QueryClient, edit: Edit) {
  for (const [key, data] of qc.getQueriesData({ queryKey: txKeys.all })) {
    if (data === undefined) continue;
    const [, type, a, b, c] = key as string[];
    if (type === "today") {
      const date = a as string;
      const scope = b as string;
      qc.setQueryData(
        key,
        patchList(
          data as TransactionItem[],
          edit,
          (i) => i.occurredOn === date && matchesScope(scope, i),
        ),
      );
    } else if (type === "history") {
      const scope = a as string;
      const cat = b as string;
      const searching = !!c;
      const inf = data as InfiniteData<HistoryPage>;
      const accepts = (i: TransactionItem) =>
        !searching && matchesScope(scope, i) && (cat === "all" || i.category?.id === cat);
      qc.setQueryData(key, {
        ...inf,
        pages: inf.pages.map((p, idx) => ({
          ...p,
          items: patchList(p.items, edit, idx === 0 ? accepts : () => false),
        })),
      });
    } else if (type === "summary") {
      const from = a as string;
      const to = b as string;
      const scope = c ?? "all";
      const inRange = (i: TransactionItem) =>
        i.occurredOn >= from && i.occurredOn <= to && matchesScope(scope, i);
      let s = data as PeriodSummary;
      if (edit.type === "add" && inRange(edit.item)) s = summaryDelta(s, edit.item, 1n);
      if (edit.type === "remove" && inRange(edit.item)) s = summaryDelta(s, edit.item, -1n);
      if (edit.type === "replace") {
        if (inRange(edit.before)) s = summaryDelta(s, edit.before, -1n);
        if (inRange(edit.item)) s = summaryDelta(s, edit.item, 1n);
      }
      qc.setQueryData(key, s);
    }
  }
}
