import type { HomeMoneyClient, Wallet, WalletKind } from "../supabase";
import { unwrap } from "./errors";
import { fromDb, toDb } from "./money";

export interface WalletRecord {
  id: string;
  memberId: string | null;
  name: string;
  kind: WalletKind;
  openingBalanceMinor: bigint;
  isArchived: boolean;
}

const WALLET_COLUMNS = "id, member_id, name, kind, opening_balance_minor, is_archived";

function mapWallet(
  w: Pick<Wallet, "id" | "member_id" | "name" | "kind" | "opening_balance_minor" | "is_archived">,
): WalletRecord {
  return {
    id: w.id,
    memberId: w.member_id,
    name: w.name,
    kind: w.kind,
    openingBalanceMinor: fromDb(w.opening_balance_minor),
    isArchived: w.is_archived,
  };
}

export async function listWallets(
  client: HomeMoneyClient,
  opts: { includeArchived?: boolean } = {},
): Promise<WalletRecord[]> {
  let q = client.from("wallets").select(WALLET_COLUMNS);
  if (!opts.includeArchived) q = q.eq("is_archived", false);
  return unwrap(await q.order("name")).map(mapWallet);
}

export interface WalletInput {
  name: string;
  kind: WalletKind;
  memberId?: string | null; // null = shared wallet
  openingBalanceMinor?: bigint;
}

export async function createWallet(
  client: HomeMoneyClient,
  input: WalletInput,
): Promise<WalletRecord> {
  return mapWallet(
    unwrap(
      await client
        .from("wallets")
        .insert({
          name: input.name,
          kind: input.kind,
          member_id: input.memberId ?? null,
          opening_balance_minor: toDb(input.openingBalanceMinor ?? 0n),
        })
        .select(WALLET_COLUMNS)
        .single(),
    ),
  );
}

export interface WalletPatch {
  name?: string;
  kind?: WalletKind;
  memberId?: string | null;
  openingBalanceMinor?: bigint;
  isArchived?: boolean;
}

export async function updateWallet(
  client: HomeMoneyClient,
  id: string,
  patch: WalletPatch,
): Promise<WalletRecord> {
  return mapWallet(
    unwrap(
      await client
        .from("wallets")
        .update({
          name: patch.name,
          kind: patch.kind,
          member_id: patch.memberId,
          opening_balance_minor: toDb(patch.openingBalanceMinor),
          is_archived: patch.isArchived,
        })
        .eq("id", id)
        .select(WALLET_COLUMNS)
        .single(),
    ),
  );
}

export const archiveWallet = (client: HomeMoneyClient, id: string) =>
  updateWallet(client, id, { isArchived: true });
