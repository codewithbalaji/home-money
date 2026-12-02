/** DueBadge semantics (docs/DESIGN.md): warning <= 3 days, danger overdue / auction <= 30 days. */
export type DueKind = "bill" | "debt_due" | "auction";
export type DueTone = "neutral" | "warning" | "danger";
export type DueLabel =
  | "overdue"
  | "today"
  | "inDays"
  | "auctionIn"
  | "auctionToday"
  | "auctionPassed";

export interface DueState {
  tone: DueTone;
  label: DueLabel;
  /** Whole days to show in the label (always >= 0). */
  days: number;
}

export const WARN_DAYS = 3;
export const AUCTION_DANGER_DAYS = 30;

export function dueState(kind: DueKind, daysLeft: number): DueState {
  if (kind === "auction") {
    if (daysLeft < 0) return { tone: "danger", label: "auctionPassed", days: -daysLeft };
    if (daysLeft === 0) return { tone: "danger", label: "auctionToday", days: 0 };
    return {
      tone: daysLeft <= AUCTION_DANGER_DAYS ? "danger" : "neutral",
      label: "auctionIn",
      days: daysLeft,
    };
  }
  if (daysLeft < 0) return { tone: "danger", label: "overdue", days: -daysLeft };
  if (daysLeft === 0) return { tone: "warning", label: "today", days: 0 };
  return { tone: daysLeft <= WARN_DAYS ? "warning" : "neutral", label: "inDays", days: daysLeft };
}
