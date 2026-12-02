import {
  COUNTRY_LIST,
  defaultDisplayName,
  draftFromCountry,
  formatInviteCode,
  INVITE_ALPHABET,
  isCompleteInviteCode,
  normalizeInviteCode,
  onboardingErrorKey,
  toCreateInput,
  weekStartFromNumber,
} from "../lib/settings-screens/onboarding";

describe("country presets prefill", () => {
  it("fills currency, timezone, locale, FY and week start for India", () => {
    expect(draftFromCountry("IN")).toEqual({
      country: "IN",
      currency: "INR",
      timezone: "Asia/Kolkata",
      locale: "en-IN",
      fyStartMonth: 4,
      weekStart: "monday",
    });
  });
  it("US starts the week on Sunday and the FY in January", () => {
    const d = draftFromCountry("US");
    expect(d).toMatchObject({ currency: "USD", fyStartMonth: 1, weekStart: "sunday" });
  });
  it("is case-insensitive and falls back to the default country", () => {
    expect(draftFromCountry("gb").currency).toBe("GBP");
    expect(draftFromCountry("ZZ").country).toBe("IN");
  });
  it("lists every preset as a country option", () => {
    expect(COUNTRY_LIST.map((c) => c.country).sort()).toEqual(["AE", "GB", "IN", "US"]);
  });
  it("maps the draft to the createHousehold input (week start as 0-6)", () => {
    const input = toCreateInput(draftFromCountry("US"), "  Our Home ", " Asha ");
    expect(input).toMatchObject({
      name: "Our Home",
      displayName: "Asha",
      countryCode: "US",
      currencyCode: "USD",
      weekStart: 0,
      fyStartMonth: 1,
    });
    expect(weekStartFromNumber(6)).toBe("saturday");
    expect(weekStartFromNumber(1)).toBe("monday");
  });
});

describe("invite codes", () => {
  it("uppercases, drops separators and ambiguous characters, caps at 6", () => {
    expect(normalizeInviteCode("abc-234")).toBe("ABC234");
    expect(normalizeInviteCode(" a b c 2 3 4 5 6")).toBe("ABC234");
    // 0, O, 1, I, L are not in the alphabet
    expect(normalizeInviteCode("0O1IL")).toBe("");
    expect(INVITE_ALPHABET).not.toMatch(/[01OIL]/);
  });
  it("is complete only at 6 valid characters", () => {
    expect(isCompleteInviteCode("ABC23")).toBe(false);
    expect(isCompleteInviteCode("ABC234")).toBe(true);
    expect(isCompleteInviteCode("ABC23O")).toBe(false);
  });
  it("groups the code for display", () => {
    expect(formatInviteCode("ABC234")).toBe("ABC 234");
    expect(formatInviteCode("ABC")).toBe("ABC");
  });
  it("maps API errors to friendly message keys", () => {
    expect(onboardingErrorKey({ code: "invalid_invite_code" })).toBe(
      "mobileOnboarding.errors.invalidInviteCode",
    );
    expect(onboardingErrorKey({ code: "invite_expired" })).toBe(
      "mobileOnboarding.errors.inviteExpired",
    );
    expect(onboardingErrorKey({ code: "invite_used" })).toBe("mobileOnboarding.errors.inviteUsed");
    expect(onboardingErrorKey({ code: "already_in_household" })).toBe(
      "mobileOnboarding.errors.alreadyInHousehold",
    );
    expect(onboardingErrorKey(new Error("boom"))).toBe("mobileOnboarding.errors.generic");
  });
});

describe("defaultDisplayName", () => {
  it("prefers the full name, else the email local part", () => {
    expect(defaultDisplayName({ user_metadata: { full_name: "Asha K" } })).toBe("Asha K");
    expect(defaultDisplayName({ email: "priya@example.com" })).toBe("Priya");
    expect(defaultDisplayName(null)).toBe("");
  });
});
