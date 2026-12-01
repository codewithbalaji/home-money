import type { HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";

export type PushPlatform = "android" | "ios" | "web";

/**
 * Register (or refresh) this device's Expo push token for the signed-in member. A token already
 * held by another member of this device is taken over. Returns the token row id.
 */
export async function registerPushToken(
  client: HomeMoneyClient,
  expoToken: string,
  platform: PushPlatform = "android",
): Promise<string> {
  return unwrap(
    await client.rpc("register_push_token", { p_expo_token: expoToken, p_platform: platform }),
  );
}

/** Remove my token (sign-out, notifications turned off). No-op if it is not mine. */
export async function unregisterPushToken(
  client: HomeMoneyClient,
  expoToken: string,
): Promise<void> {
  unwrap(await client.from("push_tokens").delete().eq("expo_token", expoToken).select("id"));
}
