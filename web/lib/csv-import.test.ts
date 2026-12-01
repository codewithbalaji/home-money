import { describe, expect, it } from "vitest";

import {
  buildRows,
  cleanAmount,
  dedupeKey,
  guessMapping,
  type ImportLookups,
  MAX_IMPORT_ROWS,
  normalizeDate,
  parseCsv,
  splitDuplicates,
} from "./csv-import";

const lookups: ImportLookups = {
  currency: "INR",
  wallets: [
    { id: "00000000-0000-4000-8000-000000000001", name: "Cash" },
    { id: "00000000-0000-4000-8000-000000000002", name: "HDFC" },
  ],
  categories: [
    { id: "00000000-0000-4000-8000-0000000000c1", name: "Grocery", kind: "expense" },
    { id: "00000000-0000-4000-8000-0000000000c2", name: "Salary", kind: "income" },
  ],
  members: [{ id: "00000000-0000-4000-8000-0000000000a1", name: "Lakshmi" }],
  defaultWalletId: "00000000-0000-4000-8000-000000000001",
  defaultMemberId: "00000000-0000-4000-8000-0000000000a1",
};

describe("parseCsv", () => {
  it("handles quotes, CRLF, BOM and blank lines", () => {
    const rows = parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n1,2\n');
    expect(rows).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
      ["1", "2"],
    ]);
  });
  it("keeps multi-line quoted cells", () => {
    expect(parseCsv('a\n"l1\nl2"')).toEqual([["a"], ["l1\nl2"]]);
  });
});

describe("mapping", () => {
  it("guesses columns from our own export header", () => {
    const m = guessMapping([
      "Date",
      "Kind",
      "Category",
      "Note",
      "Member",
      "Wallet",
      "To wallet",
      "Payment method",
      "Amount",
    ]);
    expect(m).toMatchObject({
      date: 0,
      kind: 1,
      category: 2,
      note: 3,
      member: 4,
      wallet: 5,
      amount: 8,
    });
  });
  it("leaves unknown fields unmapped", () => {
    expect(guessMapping(["Date", "Amount"]).category).toBeNull();
  });
});

describe("normalizeDate / cleanAmount", () => {
  it("accepts ISO and day-first dates and rejects impossible ones", () => {
    expect(normalizeDate("2026-12-01")).toBe("2026-12-01");
    expect(normalizeDate("1/12/2026")).toBe("2026-12-01");
    expect(normalizeDate("01-12-26")).toBe("2026-12-01");
    expect(normalizeDate("31/02/2026")).toBeNull();
    expect(normalizeDate("hello")).toBeNull();
  });
  it("strips symbols and grouping", () => {
    expect(cleanAmount("₹1,250.50")).toBe("1250.50");
    expect(cleanAmount("-300")).toBe("300");
  });
});

describe("buildRows", () => {
  const header = ["Date", "Amount", "Kind", "Category", "Wallet", "Member", "Note"];
  const mapping = guessMapping(header);

  it("validates good rows and reports bad ones with field + message key", () => {
    const rows = buildRows(
      [
        header,
        ["2026-11-30", "450.50", "expense", "grocery", "HDFC", "Lakshmi", "Vegetables"],
        ["2026-11-30", "0", "expense", "Grocery", "", "", ""],
        ["31/02/2026", "10", "expense", "Grocery", "", "", ""],
        ["2026-11-30", "10", "expense", "Nope", "Bank X", "", ""],
        ["2026-11-30", "10", "transfer", "", "", "", ""],
        ["2026-12-01", "50000", "income", "Salary", "", "", ""],
      ],
      mapping,
      lookups,
    );
    expect(rows[0]?.record).toMatchObject({
      amountMinor: 45050n,
      walletId: lookups.wallets[1]?.id,
      note: "Vegetables",
    });
    expect(rows[1]?.issues).toEqual([{ field: "amount", key: "validation.amount.positive" }]);
    expect(rows[2]?.issues[0]).toEqual({ field: "date", key: "validation.date.invalid" });
    expect(rows[3]?.issues.map((i) => i.field).sort()).toEqual(["category", "wallet"]);
    expect(rows[4]?.issues[0]?.key).toBe("webData.import.issue.transfer");
    expect(rows[5]?.record).toMatchObject({ kind: "income", amountMinor: 5_000_000n });
    expect(rows[1]?.line).toBe(3);
  });

  it("defaults to expense, default wallet and member when columns are missing", () => {
    const m = guessMapping(["date", "amount", "category"]);
    const [r] = buildRows(
      [
        ["date", "amount", "category"],
        ["2026-12-01", "20", "Grocery"],
      ],
      m,
      lookups,
    );
    expect(r?.record).toMatchObject({ kind: "expense", walletId: lookups.defaultWalletId });
  });

  it("refuses more than the row cap", () => {
    const rows = [header, ...Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => ["x"])];
    expect(() => buildRows(rows, mapping, lookups)).toThrow(RangeError);
  });
});

describe("splitDuplicates", () => {
  const rec = (note: string) => ({
    kind: "expense" as const,
    amountMinor: 100n,
    occurredOn: "2026-12-01",
    walletId: "w",
    memberId: "m",
    categoryId: "c",
    note,
  });
  it("matches date + amount + note, case-insensitively, one existing row per file row", () => {
    const existing = [dedupeKey({ occurredOn: "2026-12-01", amountMinor: 100, note: "Milk" })];
    const { fresh, duplicates } = splitDuplicates(
      [rec("milk"), rec("Milk"), rec("Eggs")],
      existing,
    );
    expect(duplicates).toBe(1);
    expect(fresh.map((r) => r.note)).toEqual(["Milk", "Eggs"]);
  });
});
