import type { IsoDate } from "@home-money/backend/dates";
import type { Category, MemberLite, TxKind, Wallet } from "../types";

/** Everything Quick Add needs in one round trip (maps to one RPC / embedded select). */
export interface QuickAddData {
  categories: Category[];
  wallets: Wallet[];
  members: MemberLite[];
  /** My transaction count per category id, for "frequent first". */
  frequency: Record<string, number>;
  defaults: { memberId: string; walletId: string };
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
}

/**
 * The seam for real data: implement this with `@home-money/backend/api` calls and assign it in
 * `source.ts`. `remove` is the Undo (soft delete).
 */
export interface QuickAddSource {
  load(): Promise<QuickAddData>;
  save(input: QuickAddInput): Promise<{ id: string }>;
  remove(id: string): Promise<void>;
}
