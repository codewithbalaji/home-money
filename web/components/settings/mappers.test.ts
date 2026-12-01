import { DATE_FORMATS } from "@home-money/backend/locale";
import { describe, expect, it } from "vitest";

import { apiErrorKey, stripValidationPrefix } from "./action-result";
import {
  DATE_FORMAT_TO_DB,
  dbToDateFormat,
  firstGrapheme,
  fromTimeInput,
  groupColor,
  reorder,
  toTimeInput,
  weekStartToInt,
} from "./mappers";

describe("mappers", () => {
  it("round-trips every date format", () => {
    for (const f of DATE_FORMATS) expect(dbToDateFormat(DATE_FORMAT_TO_DB[f])).toBe(f);
  });
  it("maps week start to the DB int", () => {
    expect([
      weekStartToInt("sunday"),
      weekStartToInt("monday"),
      weekStartToInt("saturday"),
    ]).toEqual([0, 1, 6]);
  });
  it("trims db time for inputs and back", () => {
    expect(toTimeInput("21:00:00")).toBe("21:00");
    expect(toTimeInput(null)).toBe("");
    expect(fromTimeInput("07:30")).toBe("07:30");
    expect(fromTimeInput("")).toBeNull();
  });
  it("keeps one grapheme", () => {
    expect(firstGrapheme("👩‍👧 x")).toBe("👩‍👧");
    expect(firstGrapheme("  ")).toBe("");
  });
  it("picks a colour for a group", () => {
    expect(groupColor("food")).toBe("cat-food");
    expect(groupColor("savings")).toBe("cat-other");
  });
  it("reorders by swapping and renumbering", () => {
    const rows = [
      { id: "a", sortOrder: 10 },
      { id: "b", sortOrder: 20 },
      { id: "c", sortOrder: 30 },
    ];
    expect(reorder(rows, "b", "up")).toEqual([
      { id: "b", sortOrder: 10 },
      { id: "a", sortOrder: 20 },
    ]);
    expect(reorder(rows, "a", "up")).toEqual([]);
    expect(reorder(rows, "c", "down")).toEqual([]);
  });
  it("normalizes error keys", () => {
    expect(stripValidationPrefix("validation.name.required")).toBe("name.required");
    expect(apiErrorKey("invite_used")).toBe("invite_used");
    expect(apiErrorKey("weird")).toBe("generic");
  });
});
