// send-reminders: called every 15 minutes by pg_cron (via pg_net). Decides what is due with the
// pure planner in backend/src/notifications/plan.ts, dedupes through notification_log, and sends
// through the Expo Push API. Authorized by the shared secret header `x-reminders-secret`
// (env REMINDERS_SECRET) or by the service role key as a bearer token. verify_jwt is off for this
// function (see config.jsonc) because pg_cron sends the shared secret, not a user JWT.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import {
  chunk,
  deadTokens,
  EXPO_PUSH_URL,
  type ExpoMessage,
  type ExpoTicket,
  localNow,
  type PlanBill,
  type PlanDebt,
  type PlanHousehold,
  type PlanMember,
  type PlannedNotification,
  planReminders,
  previousMonthRange,
  toExpoMessages,
} from "../../../src/notifications/plan.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authorized(req: Request): boolean {
  const secret = Deno.env.get("REMINDERS_SECRET") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const header = req.headers.get("x-reminders-secret") ?? "";
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return (
    (secret !== "" && safeEqual(header, secret)) ||
    (serviceKey !== "" && safeEqual(bearer, serviceKey))
  );
}

type Db = ReturnType<typeof createClient>;

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

async function loadAndPlan(db: Db, now: Date): Promise<PlannedNotification[]> {
  const tokens = must<{ household_id: string; member_id: string; expo_token: string }[]>(
    await db.from("push_tokens").select("household_id, member_id, expo_token"),
    "push_tokens",
  );
  if (tokens.length === 0) return [];
  const householdIds = [...new Set(tokens.map((t) => t.household_id))];

  const households = must<
    {
      id: string;
      timezone: string;
      currency_code: string;
      locale: string;
      household_settings:
        | { default_reminder_time: string }
        | { default_reminder_time: string }[]
        | null;
    }[]
  >(
    await db
      .from("households")
      .select("id, timezone, currency_code, locale, household_settings(default_reminder_time)")
      .in("id", householdIds),
    "households",
  );
  const members = must<{ id: string; household_id: string; display_name: string }[]>(
    await db
      .from("members")
      .select("id, household_id, display_name")
      .in("household_id", householdIds)
      .eq("is_active", true),
    "members",
  );
  const prefs = must<Record<string, unknown>[]>(
    await db.from("member_preferences").select("*").in("household_id", householdIds),
    "member_preferences",
  );
  const bills = must<Record<string, unknown>[]>(
    await db
      .from("bills")
      .select(
        "id, household_id, name, amount_minor, is_amount_variable, next_due_on, remind_days_before, is_active",
      )
      .in("household_id", householdIds)
      .eq("is_active", true),
    "bills",
  );
  const debts = must<Record<string, unknown>[]>(
    await db
      .from("debts")
      .select("id, household_id, name, auction_on, status")
      .in("household_id", householdIds)
      .eq("status", "active")
      .not("auction_on", "is", null),
    "debts",
  );

  const planned: PlannedNotification[] = [];
  for (const h of households) {
    const settings = Array.isArray(h.household_settings)
      ? h.household_settings[0]
      : h.household_settings;
    const household: PlanHousehold = {
      id: h.id,
      timezone: h.timezone,
      currencyCode: h.currency_code,
      locale: h.locale,
      defaultReminderTime: settings?.default_reminder_time ?? "21:00",
    };
    const today = localNow(now, h.timezone).date;
    const entries = must<{ member_id: string }[]>(
      await db
        .from("transactions")
        .select("member_id")
        .eq("household_id", h.id)
        .eq("occurred_on", today)
        .is("deleted_at", null),
      "transactions",
    );
    const withEntry = new Set(entries.map((e) => e.member_id));

    let lastMonth = null;
    if (today.endsWith("-01")) {
      const range = previousMonthRange(today);
      const totals = must<{ income_minor: number; expense_minor: number }[]>(
        await db.rpc("reminder_month_totals", {
          p_household_id: h.id,
          p_from: range.from,
          p_to: range.to,
        }),
        "reminder_month_totals",
      );
      lastMonth = {
        incomeMinor: Number(totals[0]?.income_minor ?? 0),
        expenseMinor: Number(totals[0]?.expense_minor ?? 0),
      };
    }

    const planMembers: PlanMember[] = members
      .filter((m) => m.household_id === h.id)
      .map((m) => {
        const p = prefs.find((x) => x.member_id === m.id) as Record<string, unknown> | undefined;
        return {
          id: m.id,
          displayName: m.display_name,
          tokens: tokens.filter((t) => t.member_id === m.id).map((t) => t.expo_token),
          notifyDailyNudge: (p?.notify_daily_nudge as boolean | undefined) ?? true,
          notifyBills: (p?.notify_bills as boolean | undefined) ?? true,
          notifyDebtDates: (p?.notify_debt_dates as boolean | undefined) ?? true,
          notifyMonthlySummary: (p?.notify_monthly_summary as boolean | undefined) ?? true,
          dailyNudgeTime: (p?.daily_nudge_time as string | null | undefined) ?? null,
          quietStart: (p?.quiet_hours_start as string | null | undefined) ?? null,
          quietEnd: (p?.quiet_hours_end as string | null | undefined) ?? null,
          hasEntryToday: withEntry.has(m.id),
        };
      });

    planned.push(
      ...planReminders({
        now,
        household,
        members: planMembers,
        bills: bills
          .filter((b) => b.household_id === h.id)
          .map(
            (b): PlanBill => ({
              id: b.id as string,
              name: b.name as string,
              amountMinor: Number(b.amount_minor),
              isAmountVariable: b.is_amount_variable as boolean,
              nextDueOn: b.next_due_on as string,
              remindDaysBefore: Number(b.remind_days_before),
              isActive: b.is_active as boolean,
            }),
          ),
        debts: debts
          .filter((d) => d.household_id === h.id)
          .map(
            (d): PlanDebt => ({
              id: d.id as string,
              name: d.name as string,
              auctionOn: d.auction_on as string | null,
              status: d.status as string,
            }),
          ),
        lastMonth,
      }),
    );
  }
  return planned;
}

/** Insert the log row first; only notifications whose row was newly inserted get sent. */
async function claim(db: Db, planned: PlannedNotification[]): Promise<PlannedNotification[]> {
  const claimed: PlannedNotification[] = [];
  for (const p of planned) {
    const { data, error } = await db
      .from("notification_log")
      .upsert(
        {
          household_id: p.householdId,
          member_id: p.memberId,
          kind: p.kind,
          ref_id: p.refId,
          for_date: p.forDate,
        },
        { onConflict: "member_id,kind,ref_id,for_date", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new Error(`notification_log: ${error.message}`);
    if (data && data.length > 0) claimed.push(p);
  }
  return claimed;
}

async function release(db: Db, planned: PlannedNotification[]) {
  for (const p of planned) {
    let q = db
      .from("notification_log")
      .delete()
      .eq("member_id", p.memberId)
      .eq("kind", p.kind)
      .eq("for_date", p.forDate);
    q = p.refId ? q.eq("ref_id", p.refId) : q.is("ref_id", null);
    await q;
  }
}

async function sendBatch(batch: ExpoMessage[]): Promise<ExpoTicket[]> {
  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(batch),
  });
  if (!res.ok) throw new Error(`expo push ${res.status}`);
  const body = (await res.json()) as { data?: ExpoTicket[] };
  return body.data ?? [];
}

Deno.serve(async (req) => {
  if (!authorized(req)) return json({ error: "unauthorized" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return json({ error: "misconfigured" }, 500);
  const db: Db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const dryRun = new URL(req.url).searchParams.get("dry") === "1";

  try {
    const now = new Date();
    const planned = await loadAndPlan(db, now);
    if (dryRun)
      return json({
        dry: true,
        planned: planned.map((p) => ({ key: p.dedupeKey, title: p.title, body: p.body })),
      });

    const claimed = await claim(db, planned);
    let sent = 0;
    const dead = new Set<string>();
    // Expo batches are per message (100); keep each claimed notification with its messages so a
    // failed request can release its log rows and be retried by the next run.
    for (const group of chunk(claimed, 100)) {
      const messages = toExpoMessages(group);
      try {
        for (const batch of chunk(messages, 100)) {
          const tickets = await sendBatch(batch);
          sent += tickets.filter((t) => t.status === "ok").length;
          for (const t of deadTokens(batch, tickets)) dead.add(t);
        }
      } catch (e) {
        console.error("send failed", e instanceof Error ? e.message : e);
        await release(db, group);
      }
    }
    if (dead.size > 0)
      await db
        .from("push_tokens")
        .delete()
        .in("expo_token", [...dead]);
    return json({
      planned: planned.length,
      claimed: claimed.length,
      sent,
      removedTokens: dead.size,
    });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : "error" }, 500);
  }
});
