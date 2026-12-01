import "react-native-url-polyfill/auto";
import type { Database, HomeMoneyClient } from "@home-money/backend/supabase";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import { createSecureStorage } from "./secure-storage";

export type AppSupabase = HomeMoneyClient;

let client: AppSupabase | undefined;

/** Single Supabase client. Publishable (anon) key only — never the secret key. */
export function getSupabase(): AppSupabase {
  if (client) return client;
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see app/README.md)",
    );
  }
  client = createClient<Database>(url, key, {
    auth: {
      storage: createSecureStorage(),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });
  // Refresh tokens only while the app is in the foreground.
  AppState.addEventListener("change", (state) => {
    if (!client) return;
    if (state === "active") client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
  return client;
}
