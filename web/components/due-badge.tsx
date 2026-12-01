import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";

export interface DueBadgeProps {
  /** Days until due; 0 = today, negative = overdue. */
  days: number;
}

/** Phase 2 placeholder: text badge, warning <= 3 days, danger when overdue. Never colour-only. */
export function DueBadge({ days }: DueBadgeProps) {
  const t = useTranslations("webUi");
  if (days < 0) return <Badge variant="danger">{t("overdue")}</Badge>;
  if (days === 0) return <Badge variant="warning">{t("dueToday")}</Badge>;
  return <Badge variant={days <= 3 ? "warning" : "neutral"}>{t("dueInDays", { days })}</Badge>;
}
