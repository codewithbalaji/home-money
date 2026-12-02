import type { IsoDate } from "@home-money/backend/dates";
import type { PaymentMethod } from "@home-money/backend/supabase";
import type { Category, MemberLite, TxKind, Wallet } from "../types";

/** Everything Quick Add needs in one round trip (maps to one RPC / embedded select). */
export interface QuickAddData {
  categories: Category[];
  wallets: Wallet[];
  members: MemberLite[];
  /** My transaction count per category id, for "frequent first". */
  frequency: Record<string, number>;
  defaults: { memberId: string; walletId: string; paymentMethod?: PaymentMethod };
  /** Household rule: a note is required at or above this amount. null = never. */
  requireNoteAboveMinor?: bigint | null;
}

export interface QuickAddInput {
  kind: TxKind;
  amountMinor: bigint;
  memberId: string;
  occurredOn: IsoDate;
  note: string | null;
  /** expense / income */
  categoryId: string | null;
  walletId: string | null;
  /** transfer */
  fromWalletId: string | null;
  toWalletId: string | null;
  /** Defaults to my preference when omitted. */
  paymentMethod?: PaymentMethod;
}

/** A saved transaction in form terms (for the edit screen). */
export interface QuickAddRecord extends QuickAddInput {
  id: string;
}

/**
 * The seam to the data layer. The real implementation (`api-source.ts`) uses `@home-money/backend/api`;
 * `mock-source.ts` is for tests only. `remove` is a soft delete, `restore` its Undo.
 */
export interface QuickAddSource {
  load(): Promise<QuickAddData>;
  /** `id` = client-generated uuid so a replayed (offline-queued) save never creates a duplicate. */
  save(input: QuickAddInput, id?: string): Promise<{ id: string }>;
  get(id: string): Promise<QuickAddRecord>;
  update(id: string, input: QuickAddInput): Promise<void>;
  remove(id: string): Promise<void>;
  restore(id: string): Promise<void>;
}
