import type { UpcomingItem } from "@home-money/backend/api";

export const DUE_SOON_MAX = 3;

/** Home shows at most 3, soonest first (overdue before upcoming). */
export function dueSoon(items: UpcomingItem[], max = DUE_SOON_MAX): UpcomingItem[] {
  return [...items].sort((a, b) => a.daysLeft - b.daysLeft).slice(0, max);
}
