import { amortize, interestSaved } from "@home-money/backend/finance";
import { defaultNextDue, groupBills } from "../lib/plan/bills";
import { barPct, budgetMonth, budgetState } from "../lib/plan/budget";
import { dueState } from "../lib/plan/due";
import { monthlyNeeded, monthsLeft } from "../lib/plan/goal";
import { computeSplit, defaultInterest, parseAmount } from "../lib/plan/split";
import { whatIf } from "../lib/plan/whatif";

describe("DueBadge thresholds", () => {
  it("bills: danger overdue, warning <= 3 days, neutral after", () => {
    expect(dueState("bill", -1)).toEqual({ tone: "danger", label: "overdue", days: 1 });
    expect(dueState("bill", 0).tone).toBe("warning");
    expect(dueState("bill", 3)).toEqual({ tone: "warning", label: "inDays", days: 3 });
    expect(dueState("bill", 4).tone).toBe("neutral");
  });
  it("auction: danger at 30 days or less (and once passed)", () => {
    expect(dueState("auction", 38)).toEqual({ tone: "neutral", label: "auctionIn", days: 38 });
    expect(dueState("auction", 30).tone).toBe("danger");
    expect(dueState("auction", 0).label).toBe("auctionToday");
    expect(dueState("auction", -2)).toEqual({ tone: "danger", label: "auctionPassed", days: 2 });
  });
});

describe("bills grouping", () => {
  const today = "2026-12-01";
  const b = (id: string, nextDueOn: string) => ({ id, nextDueOn });
  it("splits overdue / this week / later, soonest first", () => {
    const g = groupBills(
      [
        b("later", "2026-12-20"),
        b("od", "2026-11-28"),
        b("today", "2026-12-01"),
        b("wk", "2026-12-08"),
        b("edge", "2026-12-09"),
      ],
      today,
    );
    expect(g.overdue.map((x) => x.id)).toEqual(["od"]);
    expect(g.thisWeek.map((x) => x.id)).toEqual(["today", "wk"]);
    expect(g.later.map((x) => x.id)).toEqual(["edge", "later"]);
  });
  it("defaults the next due date to the next occurrence of the due day", () => {
    expect(defaultNextDue(today, 5)).toBe("2026-12-05");
    expect(defaultNextDue(today, 1)).toBe("2026-12-01");
    expect(defaultNextDue("2026-12-10", 5)).toBe("2027-01-05");
    expect(defaultNextDue("2027-01-31", 30)).toBe("2027-02-28");
  });
});

describe("debt payment split", () => {
  const ctx = { currency: "INR", outstandingMinor: 100_000_000n, rateBps: 1050 };
  it("defaults interest to outstanding x rate / 12 and principal to the rest", () => {
    expect(defaultInterest(100_000_000n, 1050, 2_500_000n)).toBe(875_000n);
    const r = computeSplit(
      { amountText: "25000", interestText: "", principalText: "", edited: "none" },
      ctx,
    );
    expect(r).toMatchObject({
      amount: 2_500_000n,
      interest: 875_000n,
      principal: 1_625_000n,
      error: null,
    });
  });
  it("caps default interest at the amount and keeps paise", () => {
    expect(defaultInterest(100_000_000n, 1050, 500_000n)).toBe(500_000n);
    const r = computeSplit(
      { amountText: "100.50", interestText: "", principalText: "", edited: "none" },
      ctx,
    );
    expect(r.amount).toBe(10_050n);
  });
  it("edited interest derives principal so they always sum", () => {
    const r = computeSplit(
      { amountText: "25000", interestText: "9000.50", principalText: "", edited: "interest" },
      ctx,
    );
    expect(r.interest).toBe(900_050n);
    expect(r.principal).toBe(1_599_950n);
    expect((r.interest ?? 0n) + (r.principal ?? 0n)).toBe(r.amount);
  });
  it("rejects a split bigger than the amount and a missing amount", () => {
    expect(
      computeSplit(
        { amountText: "100", interestText: "150", principalText: "", edited: "interest" },
        ctx,
      ).error,
    ).toBe("negative");
    expect(
      computeSplit({ amountText: "", interestText: "", principalText: "", edited: "none" }, ctx)
        .error,
    ).toBe("amount");
  });
  it("parses decimals and rejects junk", () => {
    expect(parseAmount("1,250.75", "INR")).toBe(125_075n);
    expect(parseAmount("12.345", "INR")).toBeNull();
    expect(parseAmount("", "INR")).toBeNull();
  });
});

describe("loan what-if", () => {
  const debt = { outstandingMinor: 80_000_000n, interestRateBps: 900, emiMinor: 1_000_000n };
  it("matches amortize / interestSaved", () => {
    const today = "2026-12-01";
    const base = amortize({
      principal: 80_000_000n,
      rateBps: 900,
      emi: 1_000_000n,
      startOn: today,
    });
    const plan = amortize({
      principal: 80_000_000n,
      rateBps: 900,
      emi: 1_000_000n,
      extraMonthly: 1_200_000n,
      startOn: today,
    });
    if (base.neverPaysOff || plan.neverPaysOff) throw new Error("expected payoff");
    const saved = interestSaved(base, plan);
    const r = whatIf(debt, 1_200_000n, today);
    expect(r).toMatchObject({
      kind: "ok",
      payoffOn: plan.payoffDate,
      months: plan.months,
      monthsSaved: saved?.monthsSaved,
      interestSavedMinor: saved?.interestSaved,
    });
    expect(plan.months).toBeLessThan(base.months);
  });
  it("is empty without an EMI and flags a payment that never closes the loan", () => {
    expect(whatIf({ ...debt, emiMinor: null }, 0n, "2026-12-01").kind).toBe("none");
    expect(whatIf({ ...debt, emiMinor: 100_000n }, 0n, "2026-12-01").kind).toBe("never");
  });
});

describe("budget state", () => {
  it("warning from 80%, danger above 100%", () => {
    expect(budgetState(79.9)).toBe("ok");
    expect(budgetState(80)).toBe("warning");
    expect(budgetState(100)).toBe("warning");
    expect(budgetState(100.1)).toBe("danger");
    expect(barPct(250)).toBe(100);
  });
  it("budget month is the month the cycle starts in", () => {
    expect(budgetMonth({ start: "2026-11-25", end: "2026-12-24" })).toBe("2026-11-01");
  });
});

describe("goal monthly needed", () => {
  it("divides what is left over the months to the target date, rounded up", () => {
    expect(monthsLeft("2027-06-01", "2026-12-01")).toBe(6);
    expect(monthlyNeeded(1_200_000n, "2027-06-01", "2026-12-01")).toBe(200_000n);
    expect(monthlyNeeded(1_200_001n, "2027-06-01", "2026-12-01")).toBe(200_001n);
  });
  it("is null with no future date or nothing left", () => {
    expect(monthlyNeeded(1000n, null, "2026-12-01")).toBeNull();
    expect(monthlyNeeded(1000n, "2026-11-01", "2026-12-01")).toBeNull();
    expect(monthlyNeeded(0n, "2027-06-01", "2026-12-01")).toBeNull();
  });
});
