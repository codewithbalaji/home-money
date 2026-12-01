import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";

export interface DueBadgeProps {
  /** Days until the date; 0 = today, negative = already passed. */
  days: number;
  /** `due` (default) for bills and EMIs; `auction` for a gold-loan auction date. */
  kind?: "due" | "auction";
}

export type DueVariant = "neutral" | "warning" | "danger";
export type DueKey = "overdue" | "today" | "inDays" | "auctionIn" | "auctionPassed";

/** Bills: warning within 3 days, danger when overdue. Auction: danger within 30 days or passed. */
export const DUE_WARNING_DAYS = 3;
export const AUCTION_DANGER_DAYS = 30;

/** Which wording and colour a countdown gets. The text always carries the meaning; colour only backs it up. */
export function dueState(
  days: number,
  kind: "due" | "auction" = "due",
): { variant: DueVariant; key: DueKey; count: number } {
  if (kind === "auction") {
    if (days < 0) return { variant: "danger", key: "auctionPassed", count: -days };
    return {
      variant: days <= AUCTION_DANGER_DAYS ? "danger" : "neutral",
      key: "auctionIn",
      count: days,
    };
  }
  if (days < 0) return { variant: "danger", key: "overdue", count: -days };
  if (days === 0) return { variant: "warning", key: "today", count: 0 };
  return {
    variant: days <= DUE_WARNING_DAYS ? "warning" : "neutral",
    key: "inDays",
    count: days,
  };
}

/** "in 3 days" / "overdue 2 days" / "auction in 28 days". Never colour-only. */
export function DueBadge({ days, kind = "due" }: DueBadgeProps) {
  const t = useTranslations("webDue");
  const s = dueState(days, kind);
  return <Badge variant={s.variant}>{t(s.key, { days: s.count })}</Badge>;
}
