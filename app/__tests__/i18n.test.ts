import i18n from "../lib/i18n";

describe("i18n (ICU)", () => {
  it("renders ICU plurals", () => {
    expect(i18n.t("mobile.auth.errors.passwordShort", { min: 1 })).toBe(
      "Use at least 1 character.",
    );
    expect(i18n.t("mobile.auth.errors.passwordShort", { min: 8 })).toBe(
      "Use at least 8 characters.",
    );
  });

  it("renders {name} placeholders", () => {
    expect(i18n.t("mobile.quickAdd.added", { amount: "₹150", category: "Snacks" })).toBe(
      "Added ₹150 · Snacks",
    );
  });

  it("renders select", () => {
    expect(i18n.t("mobile.stat.vsPrevious", { direction: "up", percent: 12, period: "Nov" })).toBe(
      "Up 12% vs Nov",
    );
  });
});
