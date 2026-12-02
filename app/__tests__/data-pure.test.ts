import type { CategoryTotal } from "@home-money/backend/api";
import { QueryClient } from "@tanstack/react-query";
import { deserializeCache, serializeCache } from "../lib/cache-serializer";
import { groupByDay, headerIndices } from "../lib/data/history";
import { toCategory } from "../lib/data/mappers";
import { applyEdit, restore, snapshot, txKeys } from "../lib/data/optimistic";
import { compare, currentCycle, shiftCycle } from "../lib/data/period";
import { buildReport } from "../lib/data/report";
import type { TransactionItem } from "../lib/types";

const tx = (
  id: string,
  day: string,
  kind: TransactionItem["kind"],
  amount: bigint,
  memberId = "m1",
): TransactionItem => ({
  id,
  kind,
  amountMinor: amount,
  category: null,
  note: null,
  memberName: "Mom",
  walletLabel: "UPI",
  occurredOn: day,
  memberId,
});

describe("History day grouping", () => {
  it("adds one header per day with money-out and money-in totals (moves excluded)", () => {
    const entries = groupByDay([
      tx("a", "2026-12-01", "expense", 15000n),
      tx("b", "2026-12-01", "expense", 5000n),
      tx("c", "2026-12-01", "income", 90000n),
      tx("d", "2026-12-01", "transfer", 20000n),
      tx("e", "2026-11-30", "expense", 700n),
    ]);
    expect(entries.map((e) => e.type)).toEqual([
      "header",
      "row",
      "row",
      "row",
      "row",
      "header",
      "row",
    ]);
    expect(entries[0]).toMatchObject({
      day: "2026-12-01",
      expenseMinor: 20000n,
      incomeMinor: 90000n,
    });
    expect(entries[5]).toMatchObject({ day: "2026-11-30", expenseMinor: 700n });
    expect(headerIndices(entries)).toEqual([0, 5]);
  });
  it("handles an empty list", () => {
    expect(groupByDay([])).toEqual([]);
  });
});

const total = (id: string, kind: "expense" | "income", amount: bigint): CategoryTotal => ({
  categoryId: id,
  name: id,
  icon: "tag",
  groupKey: "food",
  kind,
  amountMinor: amount,
  sharePct: 0,
  txnCount: 1,
});

describe("Report bars", () => {
  it("sorts largest first, computes % of total and bar ratio vs the largest", () => {
    const r = buildReport(
      [total("a", "expense", 25000n), total("b", "expense", 75000n), total("s", "income", 1n)],
      [total("b", "expense", 50000n)],
      "expense",
    );
    expect(r.rows.map((x) => x.categoryId)).toEqual(["b", "a"]);
    expect(r.rows.map((x) => x.percent)).toEqual([75, 25]);
    expect(r.rows[0]?.barRatio).toBe(1);
    expect(r.rows[1]?.barRatio).toBeCloseTo(1 / 3, 3);
    expect(r.totalMinor).toBe(100000n);
    expect(r.change).toMatchObject({ direction: "up", percent: 100 });
    expect(r.rows[0]?.change).toMatchObject({ direction: "up", percent: 50 });
    expect(r.rows[1]?.change).toBeNull(); // new this period
  });
  it("is empty (no divide by zero) without data", () => {
    const r = buildReport([], [], "income");
    expect(r).toMatchObject({ totalMinor: 0n, rows: [], change: null });
  });
});

describe("periods", () => {
  it("compares with direction, difference and percent", () => {
    expect(compare(150n, 100n)).toEqual({ direction: "up", diffMinor: 50n, percent: 50 });
    expect(compare(50n, 100n)).toEqual({ direction: "down", diffMinor: 50n, percent: 50 });
    expect(compare(5n, 0n).percent).toBeNull();
  });
  it("shifts month cycles, including a custom start day", () => {
    const c = currentCycle("2026-12-10", 1);
    expect(shiftCycle(c, -1, 1)).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(shiftCycle(c, 1, 1)).toEqual({ start: "2027-01-01", end: "2027-01-31" });
    const c25 = currentCycle("2026-12-10", 25);
    expect(c25).toEqual({ start: "2026-11-25", end: "2026-12-24" });
    expect(shiftCycle(c25, -1, 25)).toEqual({ start: "2026-10-25", end: "2026-11-24" });
  });
});

describe("persisted cache", () => {
  it("round-trips bigint money", () => {
    const back = deserializeCache(serializeCache({ a: [{ amountMinor: 123456789012n }], n: 1 }));
    expect(back).toEqual({ a: [{ amountMinor: 123456789012n }], n: 1 });
  });
});

describe("mappers", () => {
  it("maps a category group to its colour token", () => {
    expect(
      toCategory({
        id: "c",
        kind: "expense",
        name: "Petrol",
        groupKey: "transport",
        icon: "fuel",
        sortOrder: 1,
        isSystem: true,
        isArchived: false,
      }).color,
    ).toBe("cat-transport");
  });
});

describe("optimistic cache edits", () => {
  const summary = {
    incomeMinor: 0n,
    expenseMinor: 1000n,
    netMinor: -1000n,
    transfersMinor: 0n,
    txnCount: 1,
    transferCount: 0,
  };
  const setup = () => {
    const qc = new QueryClient();
    qc.setQueryData(txKeys.today("2026-12-01", "all"), [tx("old", "2026-12-01", "expense", 1000n)]);
    qc.setQueryData(txKeys.today("2026-12-01", "m2"), []);
    qc.setQueryData(txKeys.summary("2026-12-01", "2026-12-31"), summary);
    qc.setQueryData(txKeys.summary("2026-11-01", "2026-11-30"), summary);
    qc.setQueryData(txKeys.history("all", "all"), {
      pages: [{ items: [tx("old", "2026-12-01", "expense", 1000n)], nextCursor: null }],
      pageParams: [null],
    });
    return qc;
  };

  it("inserts into matching lists and this period's totals only", () => {
    const qc = setup();
    applyEdit(qc, { type: "add", item: tx("new", "2026-12-01", "expense", 15000n) });
    expect(
      (qc.getQueryData(txKeys.today("2026-12-01", "all")) as TransactionItem[]).map((x) => x.id),
    ).toEqual(["new", "old"]);
    expect(qc.getQueryData(txKeys.today("2026-12-01", "m2"))).toEqual([]); // other member's scope
    const dec = qc.getQueryData(txKeys.summary("2026-12-01", "2026-12-31")) as typeof summary;
    expect(dec).toMatchObject({ expenseMinor: 16000n, netMinor: -16000n, txnCount: 2 });
    expect(qc.getQueryData(txKeys.summary("2026-11-01", "2026-11-30"))).toEqual(summary);
  });

  it("rolls back to the snapshot", () => {
    const qc = setup();
    const snap = snapshot(qc);
    applyEdit(qc, { type: "add", item: tx("new", "2026-12-01", "income", 500n) });
    restore(qc, snap);
    expect((qc.getQueryData(txKeys.today("2026-12-01", "all")) as TransactionItem[]).length).toBe(
      1,
    );
    expect(qc.getQueryData(txKeys.summary("2026-12-01", "2026-12-31"))).toEqual(summary);
  });

  it("remove takes a row out of lists and totals", () => {
    const qc = setup();
    applyEdit(qc, { type: "remove", item: tx("old", "2026-12-01", "expense", 1000n) });
    expect(qc.getQueryData(txKeys.today("2026-12-01", "all"))).toEqual([]);
    expect(qc.getQueryData(txKeys.summary("2026-12-01", "2026-12-31"))).toMatchObject({
      expenseMinor: 0n,
      txnCount: 0,
    });
  });
});
