import { describe, expect, it } from "vitest";

import { exportHref, hasListFilters, toUrlFilters } from "./txn-filters";

describe("transaction filters to URL", () => {
  it("maps empty values to null so params leave the URL", () => {
    expect(toUrlFilters({ q: "  ", category: "", wallet: null, kind: "" })).toEqual({
      q: null,
      category: null,
      wallet: null,
      kind: null,
    });
  });

  it("trims text and keeps ids", () => {
    expect(toUrlFilters({ q: " milk ", category: "c1", wallet: "w1", kind: "expense" })).toEqual({
      q: "milk",
      category: "c1",
      wallet: "w1",
      kind: "expense",
    });
  });

  it("drops unknown kinds", () => {
    expect(toUrlFilters({ kind: "bogus" }).kind).toBeNull();
  });

  it("detects active list filters", () => {
    expect(hasListFilters(toUrlFilters({}))).toBe(false);
    expect(hasListFilters(toUrlFilters({ q: "x" }))).toBe(true);
  });

  it("carries the current query string to the export route", () => {
    expect(exportHref("?period=2026-11-01&kind=expense")).toBe(
      "/transactions/export?period=2026-11-01&kind=expense",
    );
    expect(exportHref(new URLSearchParams())).toBe("/transactions/export");
  });
});
