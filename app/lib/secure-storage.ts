import * as SecureStore from "expo-secure-store";

/** SecureStore refuses values over ~2 KB on some Android versions, so session JSON is chunked. */
export const CHUNK_SIZE = 1800;

type Store = Pick<typeof SecureStore, "getItemAsync" | "setItemAsync" | "deleteItemAsync">;

const countKey = (key: string) => `${key}.n`;
const chunkKey = (key: string, i: number) => `${key}.${i}`;

/** Supabase auth `storage` adapter backed by expo-secure-store with chunking. */
export function createSecureStorage(store: Store = SecureStore) {
  return {
    async getItem(key: string): Promise<string | null> {
      const n = Number(await store.getItemAsync(countKey(key)));
      if (!Number.isInteger(n) || n <= 0) return null;
      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        const part = await store.getItemAsync(chunkKey(key, i));
        if (part === null) return null;
        parts.push(part);
      }
      return parts.join("");
    },
    async setItem(key: string, value: string): Promise<void> {
      await this.removeItem(key);
      const n = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));
      for (let i = 0; i < n; i++) {
        await store.setItemAsync(
          chunkKey(key, i),
          value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
        );
      }
      await store.setItemAsync(countKey(key), String(n));
    },
    async removeItem(key: string): Promise<void> {
      const n = Number(await store.getItemAsync(countKey(key)));
      if (Number.isInteger(n)) {
        for (let i = 0; i < n; i++) await store.deleteItemAsync(chunkKey(key, i));
      }
      await store.deleteItemAsync(countKey(key));
    },
  };
}
