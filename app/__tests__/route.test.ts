import { resolveRoute } from "../lib/auth/route";

const session = { userId: "u1" };
const member = { householdId: "h1" };

describe("resolveRoute", () => {
  it("waits while the session is restoring", () => {
    expect(resolveRoute(undefined, undefined)).toBe("loading");
  });
  it("sends signed-out users to (auth)", () => {
    expect(resolveRoute(null, null)).toBe("(auth)");
    expect(resolveRoute(null, undefined)).toBe("(auth)");
  });
  it("waits while the member lookup is in flight", () => {
    expect(resolveRoute(session, undefined)).toBe("loading");
  });
  it("sends a session without a members row to onboarding", () => {
    expect(resolveRoute(session, null)).toBe("(onboarding)");
  });
  it("sends a member to the tabs", () => {
    expect(resolveRoute(session, member)).toBe("(tabs)");
  });
});
