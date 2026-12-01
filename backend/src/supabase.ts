/**
 * Supabase typing helpers. No client is created here: web (`@supabase/ssr`) and app
 * (`supabase-js` + their own storage) build their own clients and pass them to `./api`.
 *
 * The Row/Insert/Update aliases below mirror the database exactly, so money columns
 * (`*_minor`) are JS `number` (PostgREST returns JSON numbers). The `./api` functions convert
 * them to `bigint` at the boundary; use these raw types only when talking to supabase-js directly.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type { Database, Json } from "./database.types";

export type HomeMoneyClient = SupabaseClient<Database>;

type PublicSchema = Database["public"];
export type Tables = PublicSchema["Tables"];
export type Enums = PublicSchema["Enums"];

export type Row<T extends keyof Tables> = Tables[T]["Row"];
export type InsertRow<T extends keyof Tables> = Tables[T]["Insert"];
export type UpdateRow<T extends keyof Tables> = Tables[T]["Update"];

export type Household = Row<"households">;
export type HouseholdSettingsRow = Row<"household_settings">;
export type Member = Row<"members">;
export type MemberPreferencesRow = Row<"member_preferences">;
export type Invite = Row<"invites">;
export type Wallet = Row<"wallets">;
export type Category = Row<"categories">;
export type Transaction = Row<"transactions">;
export type Asset = Row<"assets">;
export type AssetValuation = Row<"asset_valuations">;
export type Debt = Row<"debts">;
export type DebtPaymentSplit = Row<"debt_payment_splits">;
export type Bill = Row<"bills">;
export type WalletBalanceCheck = Row<"wallet_balance_checks">;
export type Budget = Row<"budgets">;
export type Goal = Row<"goals">;
export type PushToken = Row<"push_tokens">;

export type TransactionInsert = InsertRow<"transactions">;
export type WalletInsert = InsertRow<"wallets">;
export type CategoryInsert = InsertRow<"categories">;

export type TxnKind = Enums["txn_kind"];
export type PaymentMethod = Enums["payment_method"];
export type WalletKind = Enums["wallet_kind"];
export type CategoryKind = Enums["category_kind"];
export type MemberRole = Enums["member_role"];
export type BillFrequency = Enums["bill_frequency"];
export type DebtKind = Enums["debt_kind"];
export type DebtStatus = Enums["debt_status"];
export type AssetKind = Enums["asset_kind"];
export type AssetStatus = Enums["asset_status"];
export type GoalStatus = Enums["goal_status"];
export type BalanceCheckResolution = Enums["balance_check_resolution"];
