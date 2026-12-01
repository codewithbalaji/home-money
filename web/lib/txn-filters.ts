import type { TxnKind } from "@home-money/backend/supabase";

export interface RawFilterInput {
  q?: string | null;
  category?: string | null;
  wallet?: string | null;
  kind?: string | null;
}

export interface UrlFilters {
  q: string | null;
  category: string | null;
  wallet: string | null;
  kind: TxnKind | null;
}

/** Sentinel the selects use for "no filter". */
export const ALL = "";

const KINDS: readonly string[] = ["income", "expense", "transfer"];

/**
 * Filter-bar values -> nuqs URL values. Empty / "all" values become `null` so the param is removed
 * from the URL (clean, bookmarkable URLs).
 */
export function toUrlFilters(input: RawFilterInput): UrlFilters {
  const clean = (v: string | null | undefined) => (v && v.trim() !== "" ? v.trim() : null);
  const kind = clean(input.kind);
  return {
    q: clean(input.q),
    category: clean(input.category),
    wallet: clean(input.wallet),
    kind: kind && KINDS.includes(kind) ? (kind as TxnKind) : null,
  };
}

/** True when any list filter (not period/member) is set. */
export function hasListFilters(f: UrlFilters): boolean {
  return Boolean(f.q || f.category || f.wallet || f.kind);
}

/** `/transactions/export?...` for the current query string (period, member, filters all carry over). */
export function exportHref(search: string | URLSearchParams): string {
  const qs = typeof search === "string" ? search.replace(/^\?/, "") : search.toString();
  return qs ? `/transactions/export?${qs}` : "/transactions/export";
}
