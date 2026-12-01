import { describe, expect, it } from "vitest";

import { makeHouseholdForm, passwordForm, preferencesToRow, profileForm } from "./schemas";

describe("settings schemas", () => {
  it("maps preference patches to columns", () => {
    expect(preferencesToRow({ dateFormat: "YMD_ISO", compactAmounts: false })).toEqual({
      date_format: "YMD_ISO",
      compact_amounts: false,
    });
  });
  it("parses household money fields; blank means null", () => {
    const r = makeHouseholdForm("INR").parse({
      goldRate22kPerG: "6,000".replace(",", ""),
      goldRate24kPerG: "",
      requireNoteAboveMinor: " ",
      cycleStartDay: 25,
    });
    expect(r.goldRate22kPerG).toBe(600000n);
    expect(r.goldRate24kPerG).toBeNull();
    expect(r.requireNoteAboveMinor).toBeNull();
  });
  it("rejects a cycle day above 28", () => {
    expect(makeHouseholdForm("INR").safeParse({ cycleStartDay: 29 }).success).toBe(false);
  });
  it("validates profile and password", () => {
    expect(profileForm.safeParse({ displayName: "  ", color: "cat-home" }).success).toBe(false);
    expect(profileForm.safeParse({ displayName: "Asha", color: "nope" }).success).toBe(false);
    expect(passwordForm.safeParse({ password: "longenough", confirm: "different" }).success).toBe(
      false,
    );
    expect(passwordForm.safeParse({ password: "longenough", confirm: "longenough" }).success).toBe(
      true,
    );
  });
});
