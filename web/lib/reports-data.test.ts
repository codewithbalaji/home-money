import { describe, expect, it } from "vitest";

import {
  budgetState,
  buildHeatGrid,
  buildIncomeTable,
  buildMemberMatrix,
  debtsCsv,
  heatBucket,
  incomeCsv,
  membersCsv,
  resolveFyStart,
  stackedByMember,
  sumYearRows,
  unexplainedPct,
  unexplainedTotal,
  unloggedCsv,
  weekdayAverages,
  yearCsv,
} from "./reports-data";

const cell = (m: string, c: string, amt: number, kind = "expense") => ({
  memberId: m,
  displayName: m.toUpperCase(),
  categoryId: c,
  categoryName: c,
  kind,
  amountMinor: BigInt(amt),
});

describe("members matrix", () => {
  const cells = [
    cell("a", "food", 500),
    cell("a", "rent", 1000),
    cell("b", "food", 700),
    cell("b", "pay", 9999, "income"),
  ];
  it("ignores income and sorts by total", () => {
    const m = buildMemberMatrix(cells);
    expect(m.grand).toBe(2200n);
    expect(m.members.map((x) => x.id)).toEqual(["a", "b"]);
    expect(m.categories.map((x) => x.id)).toEqual(["food", "rent"]);
  });
  it("maps to csv with a totals row", () => {
    const csv = membersCsv(buildMemberMatrix(cells), { member: "Member", total: "Total" }, 2);
    expect(csv.header).toEqual(["Member", "food", "rent", "Total"]);
    expect(csv.rows[0]).toEqual(["A", "5.00", "10.00", "15.00"]);
    expect(csv.rows[2]).toEqual(["Total", "12.00", "10.00", "22.00"]);
  });
  it("folds categories past the limit into other", () => {
    const s = stackedByMember(buildMemberMatrix(cells), 1);
    expect(s.hasOther).toBe(true);
    expect(s.rows[0]).toMatchObject({ label: "A", food: 500, other: 1000 });
  });
});

describe("income table", () => {
  const rows = ["2026-10-01", "2026-11-01"].flatMap((month, i) => [
    {
      month,
      categoryId: "s",
      categoryName: "Salary",
      amountMinor: 1000n,
      avgMonthlyMinor: 1000n,
      minMonthlyMinor: 1000n,
      maxMonthlyMinor: 1000n,
    },
    {
      month,
      categoryId: "b",
      categoryName: "Business",
      amountMinor: BigInt(i * 400),
      avgMonthlyMinor: 200n,
      minMonthlyMinor: 0n,
      maxMonthlyMinor: 400n,
    },
  ]);
  it("pivots months x sources with overall stats", () => {
    const t = buildIncomeTable(rows);
    expect(t.months).toHaveLength(2);
    expect(t.sources[0]?.name).toBe("Salary");
    expect(t.monthTotals).toEqual([1000n, 1400n]);
    expect(t.overall).toEqual({ avg: 1200n, min: 1000n, max: 1400n, total: 2400n });
  });
  it("exports month rows then avg/min/max", () => {
    const csv = incomeCsv(
      buildIncomeTable(rows),
      { month: "M", total: "T", avg: "Avg", min: "Min", max: "Max" },
      (m) => m.slice(0, 7),
      2,
    );
    expect(csv.header).toEqual(["M", "Salary", "Business", "T"]);
    expect(csv.rows[0]).toEqual(["2026-10", "10.00", "0.00", "10.00"]);
    expect(csv.rows.at(-1)?.[0]).toBe("Max");
  });
});

describe("heatmap", () => {
  it("buckets by share of the busiest day", () => {
    expect(heatBucket(0, 100)).toBe(0);
    expect(heatBucket(25, 100)).toBe(1);
    expect(heatBucket(26, 100)).toBe(2);
    expect(heatBucket(50, 100)).toBe(2);
    expect(heatBucket(75, 100)).toBe(3);
    expect(heatBucket(76, 100)).toBe(4);
    expect(heatBucket(100, 100)).toBe(4);
    expect(heatBucket(5, 0)).toBe(0);
  });
  it("lays days into week columns (Monday start)", () => {
    // 2026-11-30 is a Monday.
    const g = buildHeatGrid(
      [{ day: "2026-12-01", totalMinor: 10n }],
      "2026-11-30",
      "2026-12-07",
      1,
    );
    expect(g.cols).toBe(2);
    expect(g.cells[0]).toMatchObject({ day: "2026-11-30", row: 0, col: 0 });
    expect(g.cells[1]).toMatchObject({ day: "2026-12-01", row: 1, col: 0, level: 4 });
    expect(g.cells[7]).toMatchObject({ day: "2026-12-07", row: 0, col: 1 });
  });
});

describe("weekday averages", () => {
  it("counts zero days in the divisor", () => {
    // Mon 2026-11-30 .. Sun 2026-12-13: two of each weekday.
    const avg = weekdayAverages(
      [
        { day: "2026-11-30", totalMinor: 600n },
        { day: "2026-12-07", totalMinor: 200n },
        { day: "2026-12-05", totalMinor: 100n },
      ],
      "2026-11-30",
      "2026-12-13",
    );
    expect(avg[1]).toEqual({ weekday: 1, days: 2, avgMinor: 400n });
    expect(avg[6]).toEqual({ weekday: 6, days: 2, avgMinor: 50n });
    expect(avg[0]?.avgMinor).toBe(0n);
  });
});

describe("debts, unlogged, budgets, year", () => {
  it("maps debts to csv", () => {
    const csv = debtsCsv(
      [
        {
          name: "Home",
          outstandingMinor: 12345n,
          interestRateBps: 850,
          emiMinor: null,
          paidPct: 12.34,
          estPayoffOn: "2030-01-05",
        },
      ],
      { debt: "D", outstanding: "O", rate: "R", emi: "E", paid: "P", payoff: "Pay" },
      2,
    );
    expect(csv.rows[0]).toEqual(["Home", "123.45", "8.50", "", "12.3", "2030-01-05"]);
  });
  it("only missing money is unexplained", () => {
    const rows = [{ gapMinor: 500n }, { gapMinor: -200n }, { gapMinor: 0n }, { gapMinor: 250n }];
    expect(unexplainedTotal(rows)).toBe(750n);
    expect(unexplainedPct(750n, 10000n)).toBe(7.5);
    expect(unexplainedPct(750n, 0n)).toBeNull();
    const csv = unloggedCsv(
      [
        {
          walletName: "Cash",
          checkedOn: "2026-11-30",
          expectedMinor: 1000n,
          actualMinor: 800n,
          gapMinor: 200n,
        },
      ],
      { wallet: "W", date: "D", expected: "E", actual: "A", gap: "G" },
      2,
    );
    expect(csv.rows[0]).toEqual(["Cash", "2026-11-30", "10.00", "8.00", "2.00"]);
  });
  it("budget thresholds: warning from 80%, danger above 100%", () => {
    expect(budgetState(79.9)).toBe("ok");
    expect(budgetState(80)).toBe("warning");
    expect(budgetState(100)).toBe("warning");
    expect(budgetState(100.1)).toBe("over");
  });
  it("year csv has section totals and net", () => {
    const m = (n: number) => Array.from({ length: 12 }, () => BigInt(n));
    const rows = [
      {
        categoryName: "Pay",
        kind: "income",
        monthTotalsMinor: m(1000),
        totalMinor: 12000n,
        avgMinor: 1000n,
      },
      {
        categoryName: "Food",
        kind: "expense",
        monthTotalsMinor: m(400),
        totalMinor: 4800n,
        avgMinor: 400n,
      },
    ];
    expect(sumYearRows(rows.slice(1))[0]).toBe(400n);
    const csv = yearCsv(
      rows,
      { category: "C", total: "T", avg: "A", net: "Net", income: "In", expense: "Out" },
      Array.from({ length: 12 }, (_, i) => `M${i + 1}`),
      2,
    );
    expect(csv.header).toHaveLength(15);
    expect(csv.rows.map((r) => r[0])).toEqual(["Pay", "In", "Food", "Out", "Net"]);
    expect(csv.rows[4]?.[1]).toBe("6.00");
    expect(csv.rows[4]?.[13]).toBe("72.00");
  });
  it("resolves the FY start, never into the future", () => {
    const of = (d: string) => (d >= "2026-04-01" ? "2026-04-01" : "2025-04-01");
    expect(resolveFyStart(null, "2026-12-01", of)).toBe("2026-04-01");
    expect(resolveFyStart("2025-06-10", "2026-12-01", of)).toBe("2025-04-01");
    expect(resolveFyStart("2030-04-01", "2026-12-01", of)).toBe("2026-04-01");
    expect(resolveFyStart("junk", "2026-12-01", of)).toBe("2026-04-01");
  });
});
