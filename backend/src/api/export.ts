import type { HomeMoneyClient, Json } from "../supabase";
import { unwrap } from "./errors";

/**
 * Everything the caller can read about their household, as one JSON document (JSON backup).
 * Money stays in minor units; rows are raw database rows (snake_case). Excludes invites, push
 * tokens and the notification log. Reads the whole household: use for explicit "Export" only.
 */
export interface HouseholdExport {
  schema_version: number;
  exported_at: string;
  household: Record<string, Json>;
  settings: Record<string, Json>;
  members: Json[];
  member_preferences: Json[];
  wallets: Json[];
  categories: Json[];
  transactions: Json[];
  debts: Json[];
  debt_payment_splits: Json[];
  bills: Json[];
  assets: Json[];
  asset_valuations: Json[];
  wallet_balance_checks: Json[];
  budgets: Json[];
  goals: Json[];
}

export async function exportHousehold(client: HomeMoneyClient): Promise<HouseholdExport> {
  return unwrap(await client.rpc("export_household")) as unknown as HouseholdExport;
}
