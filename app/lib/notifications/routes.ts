/** Maps a notification tap payload (set by send-reminders, see backend/src/notifications/plan.ts) to a route. */
export type NotificationHref =
  | "/add"
  | "/(tabs)/plan/bills"
  | "/(tabs)/report"
  | { pathname: "/(tabs)/plan/loans/[id]"; params: { id: string } };

export function routeForNotification(data: unknown): NotificationHref | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, refId } = data as { type?: unknown; refId?: unknown };
  switch (type) {
    case "daily_nudge":
      return "/add";
    case "bill_due":
      return "/(tabs)/plan/bills";
    case "debt_due":
    case "auction_warning":
      return typeof refId === "string" && refId.length > 0
        ? { pathname: "/(tabs)/plan/loans/[id]", params: { id: refId } }
        : null;
    case "monthly_summary":
      return "/(tabs)/report";
    default:
      return null;
  }
}
