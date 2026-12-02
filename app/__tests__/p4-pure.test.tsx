import { screen } from "@testing-library/react-native";
import { DueBadge } from "../components/due-badge";
import i18n, { languageLocale, resolveLanguage, TAMIL_AVAILABLE } from "../lib/i18n";
import { myCategoryFrequency } from "../lib/quick-add/api-source";
import { checkForUpdate, isNewerVersion, parseVersion } from "../lib/update/check";
import { renderWithProviders } from "./test-utils";

describe("merged DueBadge", () => {
  it("warning within 3 days, text always", async () => {
    await renderWithProviders(<DueBadge kind="bill" daysLeft={3} />);
    expect(screen.getByText("Due in 3 days")).toBeTruthy();
  });
  it("neutral beyond 3 days still shows text", async () => {
    await renderWithProviders(<DueBadge kind="bill" daysLeft={9} />);
    expect(screen.getByText("Due in 9 days")).toBeTruthy();
  });
  it("auction within 30 days and overdue", async () => {
    await renderWithProviders(<DueBadge kind="auction" daysLeft={30} />);
    expect(screen.getByText("Auction in 30 days")).toBeTruthy();
  });
});

describe("language", () => {
  it("resolves from locale prefs; Tamil needs a shipped bundle", () => {
    expect(resolveLanguage(["ta-IN"], true)).toBe("ta");
    expect(resolveLanguage(["ta-IN"], false)).toBe("en");
    expect(resolveLanguage([null, "en-IN"], true)).toBe("en");
    expect(resolveLanguage([undefined, null])).toBe("en");
    expect(languageLocale("ta", "en-IN")).toBe("ta-IN");
  });
  it("switches at runtime and falls back to en for missing keys", async () => {
    expect(TAMIL_AVAILABLE).toBe(true); // backend ships a `ta` bundle now
    expect(resolveLanguage(["ta-IN"])).toBe("ta");
    i18n.addResource("en", "translation", "zz.onlyEnglish", "Only English");
    await i18n.changeLanguage("ta");
    expect(i18n.t("mobileP4.pending")).toBe("நிலுவையில்");
    expect(i18n.t("zz.onlyEnglish")).toBe("Only English"); // missing in ta -> en
    await i18n.changeLanguage("en");
    expect(i18n.t("mobileP4.pending")).toBe("Pending");
  });
});

describe("update check", () => {
  it("compares tags to the app version", () => {
    expect(parseVersion("v1.2.3")).toEqual([1, 2, 3]);
    expect(parseVersion("app-v1.2.3")).toEqual([1, 2, 3]);
    expect(parseVersion("v1.2")).toBeNull();
    expect(isNewerVersion("v0.2.0", "0.1.9")).toBe(true);
    expect(isNewerVersion("v0.1.0", "0.1.0")).toBe(false);
    expect(isNewerVersion("v0.1.0", "0.1.1")).toBe(false);
    expect(isNewerVersion("v1.0.0-rc1", "0.1.0")).toBe(false);
  });
  it("checks the network at most once a day and fails silently", async () => {
    let saved: { at: number; release: { tag: string; url: string } | null } | null = null;
    const store = {
      get: async () => saved,
      set: async (v: NonNullable<typeof saved>) => {
        saved = v;
      },
    };
    const fetcher = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        tag_name: "v0.2.0",
        html_url: "https://github.com/codewithbalaji/home-money/releases/tag/v0.2.0",
      }),
    })) as unknown as typeof fetch;
    const now = 1_000_000;
    expect((await checkForUpdate("0.1.0", store, now, fetcher))?.tag).toBe("v0.2.0");
    await checkForUpdate("0.1.0", store, now + 1000, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const failing = jest.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(
      await checkForUpdate("0.1.0", { get: async () => null, set: async () => {} }, now, failing),
    ).toBeNull();
  });
});

describe("my category frequency", () => {
  it("uses category_usage_counts filtered to me", async () => {
    const rpc = jest.fn(async () => ({
      data: [{ category_id: "c1", use_count: 4 }],
      error: null,
    }));
    const out = await myCategoryFrequency({ rpc } as never, "m1");
    expect(out).toEqual({ c1: 4 });
    expect(rpc).toHaveBeenCalledWith(
      "category_usage_counts",
      expect.objectContaining({ p_member_id: "m1" }),
    );
  });
});
