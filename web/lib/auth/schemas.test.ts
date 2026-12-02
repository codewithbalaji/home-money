import { describe, expect, it } from "vitest";

import { loginSchema, signupSchema, validateAuth } from "@/lib/auth/schemas";

describe("auth validation", () => {
  it("accepts a valid signup and trims the email", () => {
    const r = validateAuth(signupSchema, { email: "  a@b.co ", password: "longenough" });
    expect(r).toEqual({ ok: true, data: { email: "a@b.co", password: "longenough" } });
  });

  it("flags missing fields with i18n keys", () => {
    const r = validateAuth(loginSchema, { email: "", password: "" });
    expect(r).toEqual({
      ok: false,
      errors: { email: "emailRequired", password: "passwordRequired" },
    });
  });

  it("flags a malformed email", () => {
    const r = validateAuth(loginSchema, { email: "not-an-email", password: "x" });
    expect(r).toEqual({ ok: false, errors: { email: "emailInvalid" } });
  });

  it("signup needs 8+ characters but login does not re-check length", () => {
    expect(validateAuth(signupSchema, { email: "a@b.co", password: "short" })).toEqual({
      ok: false,
      errors: { password: "passwordShort" },
    });
    expect(validateAuth(loginSchema, { email: "a@b.co", password: "short" }).ok).toBe(true);
  });
});
