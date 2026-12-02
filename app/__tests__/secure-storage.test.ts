import { CHUNK_SIZE, createSecureStorage } from "../lib/secure-storage";

function memoryStore() {
  const map = new Map<string, string>();
  return {
    map,
    getItemAsync: async (k: string) => map.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => {
      map.set(k, v);
    },
    deleteItemAsync: async (k: string) => {
      map.delete(k);
    },
  };
}

describe("secure storage adapter", () => {
  it("round-trips small values", async () => {
    const store = memoryStore();
    const s = createSecureStorage(store);
    await s.setItem("k", "hello");
    expect(await s.getItem("k")).toBe("hello");
  });

  it("chunks values over the SecureStore limit and reassembles them", async () => {
    const store = memoryStore();
    const s = createSecureStorage(store);
    const big = "x".repeat(CHUNK_SIZE * 2 + 10);
    await s.setItem("session", big);
    for (const v of store.map.values()) expect(v.length).toBeLessThanOrEqual(CHUNK_SIZE);
    expect(await s.getItem("session")).toBe(big);
  });

  it("removes every chunk and shrinks cleanly on overwrite", async () => {
    const store = memoryStore();
    const s = createSecureStorage(store);
    await s.setItem("k", "y".repeat(CHUNK_SIZE * 3));
    await s.setItem("k", "short");
    expect(store.map.size).toBe(2); // one chunk + count
    await s.removeItem("k");
    expect(store.map.size).toBe(0);
    expect(await s.getItem("k")).toBeNull();
  });

  it("returns null when a chunk is missing", async () => {
    const store = memoryStore();
    const s = createSecureStorage(store);
    await s.setItem("k", "z".repeat(CHUNK_SIZE + 1));
    store.map.delete("k.1");
    expect(await s.getItem("k")).toBeNull();
  });
});
