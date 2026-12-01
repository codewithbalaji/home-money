/** Helpers for *.integration.test.ts (run against the local Supabase stack). Not exported from the package. */
import { createClient } from "@supabase/supabase-js";
import type { Database, HomeMoneyClient } from "../supabase";

declare const process: { env: Record<string, string | undefined> };

// Defaults are the Supabase CLI's well-known LOCAL dev values (see `supabase status`); override
// with SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY when your local stack differs.
const LOCAL_URL = "http://127.0.0.1:54321";
const LOCAL_PUBLISHABLE_KEY = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

function localConfig(): { url: string; key: string } {
  return {
    url: process.env.SUPABASE_URL ?? LOCAL_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY ?? LOCAL_PUBLISHABLE_KEY,
  };
}

function newClient(): HomeMoneyClient {
  const { url, key } = localConfig();
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Sign in as a seed user (see backend/README.md). */
export async function signInAs(email: string, password = "password123"): Promise<HomeMoneyClient> {
  const client = newClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign in failed for ${email}: ${error.message}`);
  return client;
}

/** Create a brand-new user (no household yet) so tests can mutate freely. */
export async function newUser(prefix = "it"): Promise<{ client: HomeMoneyClient; email: string }> {
  const client = newClient();
  const email = `${prefix}-${`${Date.now()}-${Math.random().toString(36).slice(2)}`}@example.test`;
  const { error } = await client.auth.signUp({ email, password: "password123" });
  if (error) throw new Error(`sign up failed: ${error.message}`);
  return { client, email };
}

export function newAnonClient(): HomeMoneyClient {
  return newClient();
}
