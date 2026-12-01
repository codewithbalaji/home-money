import { describe, expect, it } from "vitest";

import { createHouseholdForm, joinForm, normalizeCodeInput } from "./schemas";

describe("onboarding schemas", () => {
  it("normalizes the code box", () => {
    expect(normalizeCodeInput(" k7m-2qx9 ")).toBe("K7M2QX");
  });
  it("accepts a valid join", () => {
    expect(joinForm.safeParse({ code: "k7m2qx", displayName: " Asha " }).data).toEqual({
      code: "K7M2QX",
      displayName: "Asha",
    });
  });
  it("rejects ambiguous characters and long names", () => {
    expect(joinForm.safeParse({ code: "K7M2Q0", displayName: "A" }).success).toBe(false);
    expect(joinForm.safeParse({ code: "K7M2QX", displayName: "A".repeat(41) }).success).toBe(false);
  });
  it("requires a household name", () => {
    const r = createHouseholdForm.safeParse({
      name: "",
      displayName: "A",
      countryCode: "IN",
      currencyCode: "INR",
      timezone: "Asia/Kolkata",
      locale: "en-IN",
      fyStartMonth: 4,
      weekStart: 1,
    });
    expect(r.success).toBe(false);
  });
});
