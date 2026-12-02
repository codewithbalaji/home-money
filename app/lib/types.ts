import type { IsoDate } from "@home-money/backend/dates";
import type { CategoryColorToken } from "@home-money/backend/design";

export type TxKind = "income" | "expense" | "transfer";

export interface Category {
  id: string;
  name: string;
  /** lucide icon name, see lib/icons.ts */
  icon: string;
  color: CategoryColorToken;
  kind: "income" | "expense";
}

export interface Wallet {
  id: string;
  name: string;
  ownerName: string;
}

export interface MemberLite {
  id: string;
  name: string;
  /** Optional emoji avatar (user content). */
  emoji?: string | null;
}

/** Row shape for lists (Home today, History). Amount is always positive; direction is `kind`. */
export interface TransactionItem {
  id: string;
  kind: TxKind;
  amountMinor: bigint;
  category: Category | null;
  note: string | null;
  memberName: string;
  /** Wallet name, or "From → To" for transfers. */
  walletLabel: string;
  occurredOn: IsoDate;
  /** Owner of the spend; used for the Me / Family filter. */
  memberId?: string;
}
