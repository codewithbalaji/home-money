import { pushSupport } from "../lib/notifications/push";

jest.mock("expo-notifications", () => ({}));
jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("../lib/supabase", () => ({ getSupabase: () => ({}) }));

const ok = { os: "android", isDevice: true, ownership: "standalone", projectId: "p-1" };

describe("pushSupport", () => {
  it("is available in a real build with an EAS project", () => {
    expect(pushSupport(ok)).toEqual({ ok: true, projectId: "p-1" });
    expect(pushSupport({ ...ok, ownership: null })).toEqual({ ok: true, projectId: "p-1" });
  });
  it("degrades in Expo Go, simulators, web and without a projectId", () => {
    expect(pushSupport({ ...ok, ownership: "expo" })).toEqual({ ok: false, reason: "expo-go" });
    expect(pushSupport({ ...ok, isDevice: false })).toEqual({ ok: false, reason: "no-device" });
    expect(pushSupport({ ...ok, os: "web" })).toEqual({ ok: false, reason: "web" });
    expect(pushSupport({ ...ok, projectId: undefined })).toEqual({
      ok: false,
      reason: "no-project-id",
    });
  });
});
