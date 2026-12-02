import { describe, expect, it } from "vitest";
import {
  chunk,
  daysBetween,
  deadTokens,
  dedupeKey,
  inCatchUp,
  inQuietHours,
  inWindow,
  localNow,
  messages,
  type PlanBill,
  type PlanDebt,
  type PlanHousehold,
  type PlanInput,
  type PlanMember,
  parseTimeOfDay,
  planReminders,
  previousMonthRange,
  toExpoMessages,
  whenText,
} from "./plan";

const household: PlanHousehold = {
  id: "h1",
  timezone: "Asia/Kolkata",
  currencyCode: "INR",
  locale: "en-IN",
  defaultReminderTime: "21:00:00",
};
const member = (over: Partial<PlanMember> = {}): PlanMember => ({
  id: "m1",
  displayName: "Alice",
  tokens: ["ExponentPushToken[aaaa]"],
  notifyDailyNudge: true,
  notifyBills: true,
  notifyDebtDates: true,
  notifyMonthlySummary: true,
  dailyNudgeTime: null,
  quietStart: "22:30:00",
  quietEnd: "07:00:00",
  hasEntryToday: false,
  ...over,
});
const bill = (over: Partial<PlanBill> = {}): PlanBill => ({
  id: "b1",
  name: "Electricity",
  amountMinor: 185000,
  isAmountVariable: false,
  nextDueOn: "2026-12-05",
  remindDaysBefore: 3,
  isActive: true,
  ...over,
});
const debt = (over: Partial<PlanDebt> = {}): PlanDebt => ({
  id: "d1",
  name: "Gold loan",
  auctionOn: "2026-12-31",
  status: "active",
  ...over,
});
/** IST = UTC+5:30 */
const ist = (iso: string) => new Date(`${iso}+05:30`);
const run = (over: Partial<PlanInput> & { at: string }) => {
  const { at, ...rest } = over;
  return planReminders({
    now: ist(at),
    household,
    members: [member()],
    bills: [],
    debts: [],
    ...rest,
  });
};

describe("time helpers", () => {
  it("converts to household local time across zones and the date line", () => {
    const d = new Date("2026-12-01T18:35:00Z");
    expect(localNow(d, "Asia/Kolkata")).toEqual({ date: "2026-12-02", minutes: 5 });
    expect(localNow(d, "America/New_York")).toEqual({ date: "2026-12-01", minutes: 13 * 60 + 35 });
    expect(localNow(d, "Pacific/Auckland")).toEqual({ date: "2026-12-02", minutes: 7 * 60 + 35 });
    expect(localNow(new Date("2026-12-01T00:00:00Z"), "UTC").minutes).toBe(0);
  });
  it("respects daylight saving", () => {
    expect(localNow(new Date("2026-07-01T12:00:00Z"), "America/New_York").minutes).toBe(8 * 60);
    expect(localNow(new Date("2026-12-01T12:00:00Z"), "America/New_York").minutes).toBe(7 * 60);
  });
  it("parses times", () => {
    expect(parseTimeOfDay("21:00")).toBe(1260);
    expect(parseTimeOfDay("07:05:30")).toBe(425);
    expect(parseTimeOfDay("9:00")).toBe(540);
    expect(parseTimeOfDay("24:00")).toBeNaN();
    expect(parseTimeOfDay("12:60")).toBeNaN();
    expect(parseTimeOfDay("noon")).toBeNaN();
  });
  it("counts days between dates", () => {
    expect(daysBetween("2026-12-01", "2026-12-04")).toBe(3);
    expect(daysBetween("2026-12-04", "2026-12-01")).toBe(-3);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
  it("detects quiet hours, including spans over midnight", () => {
    const q = (h: number, m = 0) => inQuietHours(h * 60 + m, "22:30", "07:00");
    expect(q(22, 29)).toBe(false);
    expect(q(22, 30)).toBe(true);
    expect(q(23, 59)).toBe(true);
    expect(q(0)).toBe(true);
    expect(q(6, 59)).toBe(true);
    expect(q(7)).toBe(false);
    expect(q(12)).toBe(false);
  });
  it("handles same-day quiet hours and missing or degenerate bounds", () => {
    expect(inQuietHours(13 * 60, "13:00", "14:00")).toBe(true);
    expect(inQuietHours(14 * 60, "13:00", "14:00")).toBe(false);
    expect(inQuietHours(600, null, "07:00")).toBe(false);
    expect(inQuietHours(600, "22:00", null)).toBe(false);
    expect(inQuietHours(600, "10:00", "10:00")).toBe(false);
    expect(inQuietHours(600, "bad", "07:00")).toBe(false);
  });
  it("windows are 15 minutes long and wrap at midnight", () => {
    expect(inWindow(1260, 1260)).toBe(true);
    expect(inWindow(1274, 1260)).toBe(true);
    expect(inWindow(1275, 1260)).toBe(false);
    expect(inWindow(1259, 1260)).toBe(false);
    expect(inWindow(5, 23 * 60 + 55)).toBe(true);
    expect(inWindow(10, 23 * 60 + 55)).toBe(false);
    expect(inWindow(5, Number.NaN)).toBe(false);
  });
  it("catch-up runs 09:00 to 21:00", () => {
    expect(inCatchUp(8 * 60 + 59)).toBe(false);
    expect(inCatchUp(9 * 60)).toBe(true);
    expect(inCatchUp(20 * 60 + 59)).toBe(true);
    expect(inCatchUp(21 * 60)).toBe(false);
  });
  it("previous month range handles year end and leap years", () => {
    expect(previousMonthRange("2026-12-01")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(previousMonthRange("2027-01-01")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(previousMonthRange("2028-03-01")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });
});

describe("daily nudge", () => {
  it("fires in the default-time window only", () => {
    expect(run({ at: "2026-12-01T20:59:00" })).toHaveLength(0);
    const [n] = run({ at: "2026-12-01T21:00:00" });
    expect(n).toMatchObject({
      kind: "daily_nudge",
      refId: null,
      forDate: "2026-12-01",
      channelId: "reminders",
    });
    expect(n?.data).toEqual({ type: "daily_nudge" });
    expect(run({ at: "2026-12-01T21:14:00" })).toHaveLength(1);
    expect(run({ at: "2026-12-01T21:15:00" })).toHaveLength(0);
  });
  it("uses the member's own time when set", () => {
    const members = [member({ dailyNudgeTime: "18:30:00" })];
    expect(run({ at: "2026-12-01T18:40:00", members })).toHaveLength(1);
    expect(run({ at: "2026-12-01T21:00:00", members })).toHaveLength(0);
  });
  it("skips when the member already logged today, opted out, or has no token", () => {
    expect(
      run({ at: "2026-12-01T21:00:00", members: [member({ hasEntryToday: true })] }),
    ).toHaveLength(0);
    expect(
      run({ at: "2026-12-01T21:00:00", members: [member({ notifyDailyNudge: false })] }),
    ).toHaveLength(0);
    expect(run({ at: "2026-12-01T21:00:00", members: [member({ tokens: [] })] })).toHaveLength(0);
  });
  it("never fires in quiet hours, even at the chosen time", () => {
    const members = [member({ dailyNudgeTime: "23:00:00" })];
    expect(run({ at: "2026-12-01T23:00:00", members })).toHaveLength(0);
    const early = [member({ dailyNudgeTime: "06:30:00" })];
    expect(run({ at: "2026-12-01T06:30:00", members: early })).toHaveLength(0);
    const noQuiet = [member({ dailyNudgeTime: "23:00:00", quietStart: null, quietEnd: null })];
    expect(run({ at: "2026-12-01T23:00:00", members: noQuiet })).toHaveLength(1);
  });
  it("window wrapping midnight stays on the local date of the run", () => {
    const members = [member({ dailyNudgeTime: "23:55:00", quietStart: null, quietEnd: null })];
    const [n] = run({ at: "2026-12-02T00:05:00", members });
    expect(n?.forDate).toBe("2026-12-02");
  });
  it("household timezone decides the clock", () => {
    const ny: PlanHousehold = {
      ...household,
      timezone: "America/New_York",
      defaultReminderTime: "21:00",
    };
    const now = new Date("2026-12-02T02:00:00Z"); // 21:00 in New York, 07:30 in Kolkata
    expect(
      planReminders({ now, household: ny, members: [member()], bills: [], debts: [] }),
    ).toHaveLength(1);
    expect(
      planReminders({ now, household, members: [member()], bills: [], debts: [] }),
    ).toHaveLength(0);
  });
  it("messages include the member name", () => {
    expect(run({ at: "2026-12-01T21:00:00" })[0]?.body).toContain("Alice");
  });
});

describe("bill reminders", () => {
  it("fires remind_days_before days ahead, once the day starts at 09:00", () => {
    const bills = [bill()];
    expect(run({ at: "2026-12-02T08:59:00", bills })).toHaveLength(0);
    const [n] = run({ at: "2026-12-02T09:00:00", bills });
    expect(n).toMatchObject({
      kind: "bill_due",
      refId: "b1",
      channelId: "bills",
      forDate: "2026-12-02",
    });
    expect(n?.title).toBe("Electricity is due in 3 days");
    expect(n?.body).toBe("₹1,850 due 5 Dec.");
    expect(n?.data).toEqual({ type: "bill_due", refId: "b1" });
  });
  it("catches up later in the day but not after 21:00", () => {
    const bills = [bill()];
    expect(run({ at: "2026-12-02T14:07:00", bills })).toHaveLength(1);
    const members = [member({ hasEntryToday: true })];
    expect(run({ at: "2026-12-02T21:00:00", bills, members })).toHaveLength(0);
  });
  it("defers past quiet hours that cover 09:00", () => {
    const members = [member({ quietStart: "08:00", quietEnd: "10:00" })];
    const bills = [bill()];
    expect(run({ at: "2026-12-02T09:30:00", bills, members })).toHaveLength(0);
    expect(run({ at: "2026-12-02T10:00:00", bills, members })).toHaveLength(1);
  });
  it("is not sent on other days, for inactive bills, or when opted out", () => {
    expect(run({ at: "2026-12-01T09:00:00", bills: [bill()] })).toHaveLength(0);
    expect(run({ at: "2026-12-03T09:00:00", bills: [bill()] })).toHaveLength(0);
    expect(run({ at: "2026-12-02T09:00:00", bills: [bill({ isActive: false })] })).toHaveLength(0);
    expect(
      run({
        at: "2026-12-02T09:00:00",
        bills: [bill()],
        members: [member({ notifyBills: false })],
      }),
    ).toHaveLength(0);
  });
  it("supports remind_days_before 0 and 1 wording", () => {
    const today = run({ at: "2026-12-05T09:00:00", bills: [bill({ remindDaysBefore: 0 })] })[0];
    expect(today?.title).toBe("Electricity is due today");
    const tomorrow = run({ at: "2026-12-04T09:00:00", bills: [bill({ remindDaysBefore: 1 })] })[0];
    expect(tomorrow?.title).toBe("Electricity is due tomorrow");
  });
  it("variable-amount bills do not show an amount", () => {
    const [n] = run({ at: "2026-12-02T09:00:00", bills: [bill({ isAmountVariable: true })] });
    expect(n?.body).toBe("Due 5 Dec. The amount changes each time.");
  });
  it("emits one per bill per member, with distinct dedupe keys", () => {
    const members = [member(), member({ id: "m2", tokens: ["ExponentPushToken[bbbb]"] })];
    const bills = [bill(), bill({ id: "b2", name: "Rent" })];
    const out = run({ at: "2026-12-02T09:00:00", bills, members });
    expect(out).toHaveLength(4);
    expect(new Set(out.map((o) => o.dedupeKey)).size).toBe(4);
  });
});

describe("gold auction warnings", () => {
  it("fires at 30, 7 and 1 days only", () => {
    const debts = [debt({ auctionOn: "2026-12-31" })];
    const hits = ["2026-12-01", "2026-12-24", "2026-12-30"];
    for (const d of hits) {
      const [n] = run({ at: `${d}T09:00:00`, debts });
      expect(n).toMatchObject({ kind: "auction_warning", refId: "d1", channelId: "loans" });
    }
    for (const d of ["2026-12-02", "2026-12-25", "2026-12-31", "2027-01-01"]) {
      expect(run({ at: `${d}T09:00:00`, debts })).toHaveLength(0);
    }
  });
  it("wording and tap payload", () => {
    const [n] = run({ at: "2026-12-30T10:00:00", debts: [debt()] });
    expect(n?.title).toBe("Auction date tomorrow: Gold loan");
    expect(n?.body).toContain("31 Dec");
    expect(n?.data).toEqual({ type: "auction_warning", refId: "d1" });
  });
  it("skips closed loans, no auction date, and opted-out members", () => {
    expect(run({ at: "2026-12-30T09:00:00", debts: [debt({ status: "closed" })] })).toHaveLength(0);
    expect(run({ at: "2026-12-30T09:00:00", debts: [debt({ auctionOn: null })] })).toHaveLength(0);
    expect(
      run({
        at: "2026-12-30T09:00:00",
        debts: [debt()],
        members: [member({ notifyDebtDates: false })],
      }),
    ).toHaveLength(0);
  });
});

describe("monthly summary", () => {
  const lastMonth = { incomeMinor: 5000000, expenseMinor: 3250050 };
  it("fires on the 1st from 09:00 with last month's in / out / left", () => {
    expect(run({ at: "2026-12-01T08:00:00", lastMonth })).toHaveLength(0);
    const [n] = run({ at: "2026-12-01T09:00:00", lastMonth });
    expect(n).toMatchObject({ kind: "monthly_summary", refId: null, channelId: "summary" });
    expect(n?.title).toBe("November summary");
    expect(n?.body).toBe("In ₹50,000, out ₹32,500.50, left ₹17,499.50.");
    expect(n?.data).toEqual({ type: "monthly_summary" });
  });
  it("only on the 1st, only with totals, only if opted in", () => {
    expect(run({ at: "2026-12-02T09:00:00", lastMonth })).toHaveLength(0);
    expect(run({ at: "2026-12-01T09:00:00" })).toHaveLength(0);
    expect(run({ at: "2026-12-01T09:00:00", lastMonth: null })).toHaveLength(0);
    expect(
      run({
        at: "2026-12-01T09:00:00",
        lastMonth,
        members: [member({ notifyMonthlySummary: false })],
      }),
    ).toHaveLength(0);
  });
  it("left can be negative", () => {
    const text = messages.monthly(
      "2026-11-01",
      { incomeMinor: 100000, expenseMinor: 300000 },
      household,
    );
    expect(text.body).toContain("left -₹2,000");
  });
  it("uses the household's year boundary", () => {
    const [n] = run({ at: "2027-01-01T09:00:00", lastMonth });
    expect(n?.title).toBe("December summary");
  });
});

describe("dedupe and expo helpers", () => {
  it("builds stable keys, with a placeholder for household-level kinds", () => {
    expect(dedupeKey("m", "daily_nudge", null, "2026-12-01")).toBe("m|daily_nudge|-|2026-12-01");
    expect(dedupeKey("m", "bill_due", "b", "2026-12-01")).toBe("m|bill_due|b|2026-12-01");
    const a = run({ at: "2026-12-01T21:00:00" })[0];
    const b = run({ at: "2026-12-01T21:10:00" })[0];
    expect(a?.dedupeKey).toBe(b?.dedupeKey);
    expect(run({ at: "2026-12-02T21:00:00" })[0]?.dedupeKey).not.toBe(a?.dedupeKey);
  });
  it("expands to one Expo message per token", () => {
    const members = [member({ tokens: ["ExponentPushToken[a]", "ExponentPushToken[b]"] })];
    const msgs = toExpoMessages(run({ at: "2026-12-02T09:00:00", bills: [bill()], members }));
    expect(msgs.map((m) => m.to)).toEqual(["ExponentPushToken[a]", "ExponentPushToken[b]"]);
    expect(msgs[0]).toMatchObject({
      channelId: "bills",
      sound: "default",
      priority: "high",
      data: { type: "bill_due", refId: "b1" },
    });
    const nudge = toExpoMessages(run({ at: "2026-12-01T21:00:00" }));
    expect(nudge[0]?.data).toEqual({ type: "daily_nudge" });
  });
  it("chunks into batches", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([])).toEqual([]);
    expect(chunk(Array.from({ length: 250 }, (_, i) => i)).map((c) => c.length)).toEqual([
      100, 100, 50,
    ]);
  });
  it("finds dead tokens from tickets", () => {
    const batch = toExpoMessages(
      run({ at: "2026-12-01T21:00:00", members: [member({ tokens: ["a", "b", "c"] })] }),
    );
    expect(
      deadTokens(batch, [
        { status: "ok", id: "1" },
        { status: "error", details: { error: "DeviceNotRegistered" } },
        { status: "error", details: { error: "MessageRateExceeded" } },
        { status: "error", details: { error: "DeviceNotRegistered" } },
      ]),
    ).toEqual(["b"]);
  });
  it("whenText", () => {
    expect([-1, 0, 1, 2].map(whenText)).toEqual(["today", "today", "tomorrow", "in 2 days"]);
  });
});
