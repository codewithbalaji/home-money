import type { CategoryRecord, TransactionRecord } from "@home-money/backend/api";
import type { CategoryColorToken } from "@home-money/backend/design";
import type { Category, TransactionItem } from "../types";

const GROUP_COLOR: Record<string, CategoryColorToken> = {
  home: "cat-home",
  food: "cat-food",
  transport: "cat-transport",
  loans: "cat-loans",
  education: "cat-education",
  personal: "cat-personal",
  health: "cat-health",
  functions: "cat-functions",
  gold: "cat-gold",
  savings: "cat-gold",
  other: "cat-other",
};

export function groupColor(groupKey: string): CategoryColorToken {
  return GROUP_COLOR[groupKey] ?? "cat-other";
}

export function toCategory(c: CategoryRecord): Category {
  return { id: c.id, name: c.name, icon: c.icon, color: groupColor(c.groupKey), kind: c.kind };
}

/** Embedded names from `listTransactions` -> the list-row shape (no extra lookups). */
export function toTransactionItem(r: TransactionRecord): TransactionItem {
  const transfer = r.kind === "transfer";
  return {
    id: r.id,
    kind: r.kind,
    amountMinor: r.amountMinor,
    category: r.category
      ? {
          id: r.categoryId ?? "",
          name: r.category.name,
          icon: r.category.icon,
          color: groupColor(r.category.group_key),
          kind: r.kind === "income" ? "income" : "expense",
        }
      : null,
    note: r.note,
    memberName: r.member?.display_name ?? "",
    walletLabel: transfer
      ? `${r.wallet?.name ?? ""} → ${r.toWallet?.name ?? ""}`
      : (r.wallet?.name ?? ""),
    occurredOn: r.occurredOn,
    memberId: r.memberId,
  };
}

/** Offline/network failures from fetch or PostgREST (the api layer wraps them as "unknown"). */
export function isNetworkError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return /network|failed to fetch|offline|timed? ?out|internet/i.test(msg);
}
