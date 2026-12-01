/**
 * Reminder decision logic. Pure TypeScript with no imports so the Supabase Edge Function
 * (Deno, `supabase/functions/send-reminders`) and Vitest can both load it unchanged.
 *
 * The function runs every 15 minutes. Given "now" and a snapshot of each household it returns what
 * to send; the caller dedupes with `notification_log` (insert ... on conflict do nothing) using
 * `dedupeKey`, then pushes through Expo.
 *
 * Timing rules (household time zone):
 *  - daily_nudge: only inside the 15-minute window that starts at the member's `daily_nudge_time`
 *    (else the household default), only if the member has no entry today, never in quiet hours.
 *  - bill_due, auction_warning, monthly_summary: "catch-up" kinds. They are due from 09:00 until
 *    21:00 on the right day and are sent by the first run that is not in the member's quiet hours;
 *    the log row keeps it to once. A missed cron run therefore never loses a bill reminder.
 *  - bill_due fires when `next_due_on - remind_days_before == today`.
 *  - auction_warning fires 30, 7 and 1 days before `auction_on`.
 *  - monthly_summary fires on the 1st with the previous calendar month's in / out / left.
 *
 * English only for now. Message text lives here (not in the i18n JSON) because the Edge Function
 * cannot load the ICU formatter; the app's own UI strings are in `i18n/en/mobileNotify.json`.
 */

export const RUN_INTERVAL_MINUTES = 15;
export const CATCHUP_FROM = "09:00";
export const CATCHUP_UNTIL = "21:00";
export const AUCTION_DAYS_BEFORE = [30, 7, 1] as const;
export const EXPO_BATCH_SIZE = 100;
export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export type ReminderKind = "daily_nudge" | "bill_due" | "auction_warning" | "monthly_summary";
export type AndroidChannel = "reminders" | "bills" | "loans" | "summary";

export interface PlanHousehold {
  id: string;
  timezone: string;
  currencyCode: string;
  /** BCP 47, used for amount and date formatting. */
  locale: string;
  /** `HH:MM[:SS]` */
  defaultReminderTime: string;
}

export interface PlanMember {
  id: string;
  displayName: string;
  tokens: string[];
  notifyDailyNudge: boolean;
  notifyBills: boolean;
  notifyDebtDates: boolean;
  notifyMonthlySummary: boolean;
  /** null = use the household default. */
  dailyNudgeTime: string | null;
  quietStart: string | null;
  quietEnd: string | null;
  /** The member logged at least one transaction dated today (household time). */
  hasEntryToday: boolean;
}

export interface PlanBill {
  id: string;
  name: string;
  amountMinor: number;
  isAmountVariable: boolean;
  /** YYYY-MM-DD */
  nextDueOn: string;
  remindDaysBefore: number;
  isActive: boolean;
}

export interface PlanDebt {
  id: string;
  name: string;
  /** YYYY-MM-DD or null */
  auctionOn: string | null;
  status: "active" | "closed" | string;
}

export interface PlanMonthTotals {
  incomeMinor: number;
  expenseMinor: number;
}

export interface PlanInput {
  now: Date;
  household: PlanHousehold;
  members: PlanMember[];
  bills: PlanBill[];
  debts: PlanDebt[];
  /** Totals for `previousMonthRange(today)`; only needed on the 1st. */
  lastMonth?: PlanMonthTotals | null;
}

export interface PlannedNotification {
  householdId: string;
  memberId: string;
  kind: ReminderKind;
  /** bill / debt id; null for household-level kinds. Matches `notification_log.ref_id`. */
  refId: string | null;
  /** Household-local date; matches `notification_log.for_date`. */
  forDate: string;
  dedupeKey: string;
  title: string;
  body: string;
  channelId: AndroidChannel;
  /** Tap payload; the app maps `type` to a route. */
  data: { type: ReminderKind; refId?: string };
  tokens: string[];
}

// ---------------------------------------------------------------------------------------------
// time helpers
// ---------------------------------------------------------------------------------------------

export interface LocalNow {
  /** YYYY-MM-DD in the household time zone */
  date: string;
  /** minutes since local midnight */
  minutes: number;
}

export function localNow(now: Date, timeZone: string): LocalNow {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/** `HH:MM` or `HH:MM:SS` to minutes since midnight; NaN when malformed. */
export function parseTimeOfDay(value: string): number {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!m) return Number.NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h > 23 || min > 59 ? Number.NaN : h * 60 + min;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Quiet hours may span midnight (22:30 to 07:00). Equal or missing bounds mean "no quiet hours". */
export function inQuietHours(minutes: number, start: string | null, end: string | null): boolean {
  if (start === null || end === null) return false;
  const s = parseTimeOfDay(start);
  const e = parseTimeOfDay(end);
  if (Number.isNaN(s) || Number.isNaN(e) || s === e) return false;
  return s < e ? minutes >= s && minutes < e : minutes >= s || minutes < e;
}

/** True while `minutes` is within `RUN_INTERVAL_MINUTES` after `startMinutes` (wraps at midnight). */
export function inWindow(minutes: number, startMinutes: number): boolean {
  if (Number.isNaN(startMinutes)) return false;
  return (minutes - startMinutes + 1440) % 1440 < RUN_INTERVAL_MINUTES;
}

export function inCatchUp(minutes: number): boolean {
  return minutes >= parseTimeOfDay(CATCHUP_FROM) && minutes < parseTimeOfDay(CATCHUP_UNTIL);
}

/** First and last day of the calendar month before `today`. */
export function previousMonthRange(today: string): { from: string; to: string } {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const prev = new Date(Date.UTC(y, m - 2, 1));
  const last = new Date(Date.UTC(y, m - 1, 0));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(prev), to: iso(last) };
}

// ---------------------------------------------------------------------------------------------
// message text
// ---------------------------------------------------------------------------------------------

function fmtMoney(minor: number, h: PlanHousehold): string {
  const opts = { style: "currency", currency: h.currencyCode } as const;
  const digits = new Intl.NumberFormat(h.locale, opts).resolvedOptions().maximumFractionDigits ?? 2;
  const value = minor / 10 ** digits;
  return new Intl.NumberFormat(h.locale, {
    ...opts,
    minimumFractionDigits: Number.isInteger(value) ? 0 : digits,
    maximumFractionDigits: Number.isInteger(value) ? 0 : digits,
  }).format(value);
}

function fmtDay(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

function fmtMonth(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

export function whenText(days: number): string {
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

export const messages = {
  dailyNudge: (name: string) => ({
    title: "Anything to add today?",
    body: `Nothing logged yet, ${name}. It only takes a few seconds.`,
  }),
  billDue: (bill: PlanBill, days: number, h: PlanHousehold) => ({
    title: `${bill.name} is due ${whenText(days)}`,
    body: bill.isAmountVariable
      ? `Due ${fmtDay(bill.nextDueOn, h.locale)}. The amount changes each time.`
      : `${fmtMoney(bill.amountMinor, h)} due ${fmtDay(bill.nextDueOn, h.locale)}.`,
  }),
  auction: (debt: PlanDebt, days: number, h: PlanHousehold) => ({
    title: `Auction date ${whenText(days)}: ${debt.name}`,
    body: `The auction date is ${fmtDay(debt.auctionOn ?? "", h.locale)}. Repay or renew before then.`,
  }),
  monthly: (monthIso: string, totals: PlanMonthTotals, h: PlanHousehold) => ({
    title: `${fmtMonth(monthIso, h.locale)} summary`,
    body: `In ${fmtMoney(totals.incomeMinor, h)}, out ${fmtMoney(totals.expenseMinor, h)}, left ${fmtMoney(
      totals.incomeMinor - totals.expenseMinor,
      h,
    )}.`,
  }),
};

// ---------------------------------------------------------------------------------------------
// the plan
// ---------------------------------------------------------------------------------------------

export function dedupeKey(
  memberId: string,
  kind: ReminderKind,
  refId: string | null,
  forDate: string,
): string {
  return `${memberId}|${kind}|${refId ?? "-"}|${forDate}`;
}

export function planReminders(input: PlanInput): PlannedNotification[] {
  const { now, household, members, bills, debts, lastMonth } = input;
  const local = localNow(now, household.timezone);
  const out: PlannedNotification[] = [];
  const push = (
    m: PlanMember,
    kind: ReminderKind,
    refId: string | null,
    text: { title: string; body: string },
    channelId: AndroidChannel,
  ) => {
    out.push({
      householdId: household.id,
      memberId: m.id,
      kind,
      refId,
      forDate: local.date,
      dedupeKey: dedupeKey(m.id, kind, refId, local.date),
      title: text.title,
      body: text.body,
      channelId,
      data: refId ? { type: kind, refId } : { type: kind },
      tokens: m.tokens,
    });
  };

  const catchUp = inCatchUp(local.minutes);
  const dueBills = bills.filter(
    (b) => b.isActive && daysBetween(local.date, b.nextDueOn) === b.remindDaysBefore,
  );
  const auctions = debts.flatMap((d) => {
    if (d.status !== "active" || !d.auctionOn) return [];
    const days = daysBetween(local.date, d.auctionOn);
    return (AUCTION_DAYS_BEFORE as readonly number[]).includes(days) ? [{ debt: d, days }] : [];
  });
  const isFirst = local.date.endsWith("-01");

  for (const m of members) {
    if (m.tokens.length === 0) continue;
    const quiet = inQuietHours(local.minutes, m.quietStart, m.quietEnd);
    if (quiet) continue;

    if (m.notifyDailyNudge && !m.hasEntryToday) {
      const at = parseTimeOfDay(m.dailyNudgeTime ?? household.defaultReminderTime);
      if (inWindow(local.minutes, at)) {
        push(m, "daily_nudge", null, messages.dailyNudge(m.displayName), "reminders");
      }
    }
    if (!catchUp) continue;
    if (m.notifyBills) {
      for (const b of dueBills) {
        push(
          m,
          "bill_due",
          b.id,
          messages.billDue(b, daysBetween(local.date, b.nextDueOn), household),
          "bills",
        );
      }
    }
    if (m.notifyDebtDates) {
      for (const a of auctions) {
        push(m, "auction_warning", a.debt.id, messages.auction(a.debt, a.days, household), "loans");
      }
    }
    if (m.notifyMonthlySummary && isFirst && lastMonth) {
      const { from } = previousMonthRange(local.date);
      push(m, "monthly_summary", null, messages.monthly(from, lastMonth, household), "summary");
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Expo push helpers
// ---------------------------------------------------------------------------------------------

export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  data: { type: ReminderKind; refId?: string };
  channelId: AndroidChannel;
  sound: "default";
  priority: "high";
}

export function toExpoMessages(planned: PlannedNotification[]): ExpoMessage[] {
  return planned.flatMap((p) =>
    p.tokens.map((to) => ({
      to,
      title: p.title,
      body: p.body,
      data: p.data.refId ? { type: p.data.type, refId: p.data.refId } : { type: p.data.type },
      channelId: p.channelId,
      sound: "default" as const,
      priority: "high" as const,
    })),
  );
}

export function chunk<T>(items: T[], size: number = EXPO_BATCH_SIZE): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export interface ExpoTicket {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

/** Tokens Expo says are dead; `tickets[i]` answers `batch[i]`. */
export function deadTokens(batch: ExpoMessage[], tickets: ExpoTicket[]): string[] {
  const dead: string[] = [];
  tickets.forEach((t, i) => {
    const to = batch[i]?.to;
    if (to && t.status === "error" && t.details?.error === "DeviceNotRegistered") dead.push(to);
  });
  return dead;
}
