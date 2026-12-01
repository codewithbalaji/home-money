import type { TransactionItem } from "../types";

export type HistoryEntry =
  | { type: "header"; day: string; expenseMinor: bigint; incomeMinor: bigint }
  | { type: "row"; tx: TransactionItem };

/**
 * Flatten newest-first transactions into `[header, rows..., header, rows...]` for a FlashList with
 * sticky headers. Day totals count money out / in only (moves between wallets are neither).
 */
export function groupByDay(items: TransactionItem[]): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  let header: Extract<HistoryEntry, { type: "header" }> | null = null;
  for (const tx of items) {
    if (!header || header.day !== tx.occurredOn) {
      header = { type: "header", day: tx.occurredOn, expenseMinor: 0n, incomeMinor: 0n };
      out.push(header);
    }
    if (tx.kind === "expense") header.expenseMinor += tx.amountMinor;
    else if (tx.kind === "income") header.incomeMinor += tx.amountMinor;
    out.push({ type: "row", tx });
  }
  return out;
}

/** Indices of the header entries (FlashList `stickyHeaderIndices`). */
export function headerIndices(entries: HistoryEntry[]): number[] {
  const idx: number[] = [];
  entries.forEach((e, i) => {
    if (e.type === "header") idx.push(i);
  });
  return idx;
}
