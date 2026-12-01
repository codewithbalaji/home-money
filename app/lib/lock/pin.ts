import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { type AttemptState, isValidPin, parseAttempts } from "./state";

const SALT_KEY = "lock.pin.salt";
const HASH_KEY = "lock.pin.hash";
const ATTEMPTS_KEY = "lock.attempts";

type Store = Pick<typeof SecureStore, "getItemAsync" | "setItemAsync" | "deleteItemAsync">;

/** salted SHA-256 of the PIN, hex. The PIN itself is never stored. */
export async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function newSalt(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compare without bailing out at the first differing character. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function savePin(pin: string, store: Store = SecureStore): Promise<void> {
  if (!isValidPin(pin)) throw new Error("invalid_pin");
  const salt = await newSalt();
  await store.setItemAsync(SALT_KEY, salt);
  await store.setItemAsync(HASH_KEY, await hashPin(pin, salt));
}

export async function hasPin(store: Store = SecureStore): Promise<boolean> {
  return (await store.getItemAsync(HASH_KEY)) !== null;
}

export async function verifyPin(pin: string, store: Store = SecureStore): Promise<boolean> {
  const [salt, hash] = await Promise.all([
    store.getItemAsync(SALT_KEY),
    store.getItemAsync(HASH_KEY),
  ]);
  if (!salt || !hash) return false;
  return safeEqual(await hashPin(pin, salt), hash);
}

export async function clearPin(store: Store = SecureStore): Promise<void> {
  await Promise.all([
    store.deleteItemAsync(SALT_KEY),
    store.deleteItemAsync(HASH_KEY),
    store.deleteItemAsync(ATTEMPTS_KEY),
  ]);
}

/** Attempts survive an app restart so killing the app does not reset the cooldown. */
export async function loadAttempts(store: Store = SecureStore): Promise<AttemptState> {
  return parseAttempts(await store.getItemAsync(ATTEMPTS_KEY));
}

export async function saveAttempts(state: AttemptState, store: Store = SecureStore): Promise<void> {
  await store.setItemAsync(ATTEMPTS_KEY, JSON.stringify(state));
}
