import type { CategoryRecord } from "@home-money/backend/api";

export interface SortUpdate {
  id: string;
  sortOrder: number;
}

/**
 * Move one category up/down inside `list` (already filtered to one kind, in display order).
 * Returns the sort_order updates needed (empty when it can't move). Orders are renumbered
 * 0..n-1 only when needed, so repeated moves never collide even if stored orders tie.
 */
export function moveCategory(
  list: Pick<CategoryRecord, "id" | "sortOrder">[],
  id: string,
  direction: "up" | "down",
): SortUpdate[] {
  const from = list.findIndex((c) => c.id === id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= list.length) return [];
  const next = list.map((c) => c.id);
  const a = next[from] as string;
  next[from] = next[to] as string;
  next[to] = a;
  const current = new Map(list.map((c) => [c.id, c.sortOrder]));
  return next
    .map((cid, i) => ({ id: cid, sortOrder: i }))
    .filter((u) => current.get(u.id) !== u.sortOrder);
}
