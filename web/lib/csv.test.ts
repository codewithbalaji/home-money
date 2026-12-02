import { describe, expect, it } from "vitest";

import { csvCell, csvLine, plainAmount, toCsv } from "./csv";

describe("csv", () => {
  it("quotes cells with commas, quotes and newlines", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell(null)).toBe("");
  });

  it("neutralises spreadsheet formulas in text columns only", () => {
    expect(csvCell("=SUM(A1)", { text: true })).toBe("'=SUM(A1)");
    expect(csvCell("-5", { text: false })).toBe("-5");
  });

  it("joins rows with CRLF", () => {
    expect(csvLine(["a", 1, null])).toBe("a,1,\r\n");
    expect(toCsv(["h1", "h2"], [["x", "y"]])).toBe("h1,h2\r\nx,y\r\n");
  });

  it("formats plain amounts without symbols or grouping", () => {
    expect(plainAmount(15000)).toBe("150.00");
    expect(plainAmount(5n)).toBe("0.05");
    expect(plainAmount(10_000_000n)).toBe("100000.00");
    expect(plainAmount(-1250)).toBe("-12.50");
    expect(plainAmount(1500, 0)).toBe("1500");
  });
});
