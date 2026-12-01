import type { HomeMoneyClient } from "@home-money/backend/supabase";
import { getSupabase } from "../supabase";

/** The app's Supabase client typed for `@home-money/backend/api` (the client is created once in lib/supabase). */
export function api(): HomeMoneyClient {
  return getSupabase() as unknown as HomeMoneyClient;
}
