import type {
  CashflowMonth,
  IncomeBySourceRow,
  NetWorthPoint,
  UpcomingItem,
} from "@home-money/backend/api";
import { linePoints } from "../components/report/net-worth";
import {
  buildAssetInput,
  daysSince,
  goldPreview,
  groupAssets,
  quantityText,
} from "../lib/data/assets";
import { canBook, gapKind, gapMagnitude } from "../lib/data/balance-check";
import { dueSoon } from "../lib/data/due";
import {
  buildIncomeSources,
  buildNetWorth,
  buildTrend,
  monthsRange,
  trendRange,
} from "../lib/data/trend";
import { countCategories } from "../lib/quick-add/api-source";

const cf = (month: string, inc: bigint, exp: bigint): CashflowMonth => ({
  month,
  incomeMinor: inc,
  expenseMinor: exp,
  fixedExpenseMinor: 0n,
  everydayExpenseMinor: exp,
  netMinor: inc - exp,
});

describe("trend mapping", () => {
  const series = [
    cf("2026-10-01", 100n, 50n),
    cf("2026-11-01", 0n, 200n),
    cf("2026-12-01", 150n, 100n),
  ];
  it("labels calendar months as is and computes net and relative heights", () => {
    const bars = buildTrend(series, 1);
    expect(bars.map((b) => b.month)).toEqual([10, 11, 12]);
    expect(bars.map((b) => b.netMinor)).toEqual([50n, -200n, 50n]);
    expect(bars[1]?.outRatio).toBe(1); // the tallest bar of the chart
    expect(bars[0]?.inRatio).toBe(0.5);
    expect(bars[1]?.inRatio).toBe(0);
  });
  it("names a cycle after the month it ends in when the cycle starts mid-month", () => {
    expect(
      buildTrend([cf("2026-11-01", 1n, 1n), cf("2026-12-01", 1n, 1n)], 25).map((b) => b.month),
    ).toEqual([12, 1]);
  });
  it("asks for the last 6 cycles / months", () => {
    expect(trendRange("2026-12-01", 1)).toEqual({ from: "2026-07-01", to: "2026-12-31" });
    expect(trendRange("2026-12-01", 25)).toEqual({ from: "2026-06-25", to: "2026-12-24" });
    expect(monthsRange("2026-12-15")).toEqual({ from: "2026-07-01", to: "2026-12-15" });
  });
});

describe("income by source", () => {
  const row = (month: string, id: string, name: string, amount: bigint): IncomeBySourceRow => ({
    month,
    categoryId: id,
    categoryName: name,
    amountMinor: amount,
    txnCount: 1,
    avgMonthlyMinor: 150n,
    minMonthlyMinor: 0n,
    maxMonthlyMinor: 300n,
  });
  it("sums per source, largest first, carrying avg / min / max", () => {
    const out = buildIncomeSources([
      row("2026-11-01", "a", "Rent", 100n),
      row("2026-12-01", "a", "Rent", 300n),
      row("2026-12-01", "b", "Salary", 900n),
      row("2026-12-01", "c", "Gift", 0n),
    ]);
    expect(out.map((s) => [s.name, s.totalMinor])).toEqual([
      ["Salary", 900n],
      ["Rent", 400n],
    ]);
    expect(out[1]).toMatchObject({ avgMinor: 150n, minMinor: 0n, maxMinor: 300n });
  });
});

describe("net worth math", () => {
  const pt = (month: string, assets: bigint, debts: bigint): NetWorthPoint => ({
    month,
    propertyMinor: assets - 100n,
    goldMinor: 100n,
    savingsMinor: 0n,
    investmentMinor: 0n,
    vehicleMinor: 0n,
    otherMinor: 0n,
    assetsMinor: assets,
    debtsMinor: debts,
    netMinor: assets - debts,
  });
  it("is assets by kind minus debts, with the change over the window", () => {
    const v = buildNetWorth([pt("2026-07-01", 1000n, 400n), pt("2026-12-01", 1500n, 300n)]);
    expect(v?.netMinor).toBe(1200n);
    expect(v?.byKind.map((k) => k.kind)).toEqual(["property", "gold"]); // zero kinds dropped
    expect(v?.byKind.reduce((s, k) => s + k.minor, 0n)).toBe(v?.assetsMinor);
    expect(v?.changeMinor).toBe(600n);
    expect(v?.points.map((p) => p.month)).toEqual([7, 12]);
  });
  it("can be negative and has no change with one point; null without data", () => {
    const v = buildNetWorth([pt("2026-12-01", 100n, 400n)]);
    expect(v?.netMinor).toBe(-300n);
    expect(v?.changeMinor).toBeNull();
    expect(buildNetWorth([])).toBeNull();
  });
  it("scales the line into the box", () => {
    const pts = linePoints([0n, 50n, 100n], 100, 100);
    expect(pts[0]?.[1]).toBeGreaterThan(pts[2]?.[1] ?? 0); // higher value = smaller y
    expect(linePoints([5n, 5n], 100, 100).map((p) => p[1])).toEqual([50, 50]);
  });
});

describe("due soon", () => {
  const item = (
    n: number,
    daysLeft: number,
    kind: UpcomingItem["kind"] = "bill",
  ): UpcomingItem => ({
    kind,
    itemId: `i${n}`,
    name: `n${n}`,
    dueOn: "2026-12-01",
    daysLeft,
    amountMinor: null,
    isAmountVariable: false,
    remindDaysBefore: 1,
    categoryId: null,
    walletId: null,
    debtId: null,
  });
  it("caps at 3, soonest (overdue first)", () => {
    const out = dueSoon([item(1, 5), item(2, 1), item(3, -2), item(4, 0), item(5, 7)]);
    expect(out.map((i) => i.name)).toEqual(["n3", "n4", "n2"]);
  });
});

describe("balance check gap", () => {
  it("positive gap = unlogged spend (can book); negative = extra; zero = match", () => {
    expect(gapKind(30000n)).toBe("unlogged");
    expect(canBook({ gapMinor: 30000n })).toBe(true);
    expect(gapKind(-500n)).toBe("extra");
    expect(canBook({ gapMinor: -500n })).toBe(false);
    expect(gapKind(0n)).toBe("match");
    expect(gapMagnitude(-500n)).toBe(500n);
  });
});

describe("assets", () => {
  const rates = { rate22k: 600000n, rate24k: 650000n };
  it("previews gold value from grams in the household unit x the purity rate", () => {
    // 5 sovereign = 40 g; 40 g x ₹6,000.00/g (22K)
    expect(goldPreview("5", "sovereign", 22, rates)).toEqual({
      grams: "40.000",
      valueMinor: 24000000n,
    });
    expect(goldPreview("40", "gram", 24, rates)?.valueMinor).toBe(26000000n);
    expect(goldPreview("abc", "gram", 22, rates)).toBeNull();
    expect(goldPreview("5", "gram", 22, { rate22k: null, rate24k: null })).toBeNull();
  });
  it("derives a missing purity rate from the other", () => {
    expect(goldPreview("1", "gram", 24, { rate22k: 600000n, rate24k: null })?.valueMinor).toBe(
      654545n,
    );
  });
  it("builds API input: gold keeps grams when the quantity text is untouched", () => {
    const base = {
      kind: "gold" as const,
      name: "Chain",
      status: "held" as const,
      value: "",
      quantity: "1.25",
      purity: 22 as const,
    };
    const ctx = { unit: "sovereign" as const, currency: "INR", rates };
    const r = buildAssetInput(base, { ...ctx, keepGrams: { text: "1.25", grams: "10.004" } });
    expect(r).toMatchObject({ ok: true, input: { goldGrams: "10.004", goldPurity: 22 } });
    expect(buildAssetInput(base, ctx)).toMatchObject({
      ok: true,
      input: { goldGrams: "10.000", valueMinor: 6000000n },
    });
    expect(buildAssetInput({ ...base, quantity: "" }, ctx)).toEqual({
      ok: false,
      error: "quantity",
    });
    expect(buildAssetInput(base, { ...ctx, rates: { rate22k: null, rate24k: null } })).toEqual({
      ok: false,
      error: "rate",
    });
  });
  it("validates plain assets", () => {
    const f = {
      kind: "property" as const,
      name: "Plot",
      status: "held" as const,
      value: "12,50,000",
      quantity: "",
      purity: 22 as const,
    };
    const ctx = { unit: "gram" as const, currency: "INR", rates };
    expect(buildAssetInput(f, ctx)).toMatchObject({ ok: true, input: { valueMinor: 125000000n } });
    expect(buildAssetInput({ ...f, value: "x" }, ctx)).toEqual({ ok: false, error: "value" });
    expect(buildAssetInput({ ...f, name: " " }, ctx)).toEqual({ ok: false, error: "name" });
  });
  it("formats quantities, rate age and groups", () => {
    expect(quantityText("40.000", "sovereign")).toBe("5");
    expect(quantityText("10.000", "gram")).toBe("10");
    expect(quantityText("12.500", "gram")).toBe("12.5");
    expect(daysSince("2026-11-28", "2026-12-01")).toBe(3);
    const a = (id: string, kind: "gold" | "savings", status: "held" | "sold", v: bigint) =>
      ({
        id,
        kind,
        name: id,
        valueMinor: v,
        goldGrams: null,
        goldPurity: null,
        status,
        rentCategoryId: null,
        valuedOn: "2026-12-01",
      }) as const;
    const groups = groupAssets([
      a("a", "savings", "held", 5n),
      a("b", "gold", "held", 7n),
      a("c", "gold", "sold", 9n),
    ]);
    expect(groups.map((g) => [g.kind, g.totalMinor])).toEqual([
      ["gold", 7n],
      ["savings", 5n],
    ]);
  });
});

describe("my category frequency", () => {
  it("counts category ids and skips nulls", () => {
    expect(
      countCategories([
        { category_id: "a" },
        { category_id: "a" },
        { category_id: null },
        { category_id: "b" },
      ]),
    ).toEqual({ a: 2, b: 1 });
  });
});
