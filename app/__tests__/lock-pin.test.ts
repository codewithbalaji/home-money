import {
  clearPin,
  hashPin,
  hasPin,
  loadAttempts,
  safeEqual,
  saveAttempts,
  savePin,
  verifyPin,
} from "../lib/lock/pin";

jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  // Deterministic stand-in: not a real hash, but distinct per input.
  digestStringAsync: async (_alg: string, data: string) => `h(${data})`,
  getRandomBytesAsync: async (n: number) => new Uint8Array(n).fill(171),
}));
jest.mock("expo-secure-store", () => ({}));

function fakeStore() {
  const m = new Map<string, string>();
  return {
    m,
    getItemAsync: async (k: string) => m.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void m.set(k, v),
    deleteItemAsync: async (k: string) => void m.delete(k),
  };
}

describe("PIN storage", () => {
  it("stores a salted hash, never the PIN", async () => {
    const store = fakeStore();
    await savePin("2468", store);
    const stored = [...store.m.values()].join("|");
    expect(stored.replace(/h\(.*?\)/, "")).not.toContain("2468");
    expect(store.m.get("lock.pin.salt")).toBe("ab".repeat(16));
    expect(store.m.get("lock.pin.hash")).toBe(`h(${"ab".repeat(16)}:2468)`);
    expect(await hasPin(store)).toBe(true);
  });
  it("verifies right and wrong PINs", async () => {
    const store = fakeStore();
    await savePin("2468", store);
    expect(await verifyPin("2468", store)).toBe(true);
    expect(await verifyPin("2469", store)).toBe(false);
    expect(await verifyPin("", store)).toBe(false);
  });
  it("rejects invalid PINs and an empty store", async () => {
    const store = fakeStore();
    await expect(savePin("12", store)).rejects.toThrow("invalid_pin");
    expect(await hasPin(store)).toBe(false);
    expect(await verifyPin("1234", store)).toBe(false);
  });
  it("clearing removes hash, salt and attempts", async () => {
    const store = fakeStore();
    await savePin("2468", store);
    await saveAttempts({ failures: 2, lockedUntil: 10 }, store);
    expect(await loadAttempts(store)).toEqual({ failures: 2, lockedUntil: 10 });
    await clearPin(store);
    expect(store.m.size).toBe(0);
    expect(await loadAttempts(store)).toEqual({ failures: 0, lockedUntil: 0 });
  });
  it("hashes depend on salt and PIN", async () => {
    expect(await hashPin("1234", "a")).not.toBe(await hashPin("1234", "b"));
    expect(await hashPin("1234", "a")).not.toBe(await hashPin("1235", "a"));
  });
  it("safeEqual compares whole strings", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
