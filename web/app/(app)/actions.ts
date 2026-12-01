"use server";

import {
  categoryUsageCounts,
  createTransaction,
  listCategories,
  listMembers,
  listWallets,
  restoreTransaction,
  softDeleteTransaction,
  updateTransaction,
} from "@home-money/backend/api";
import { z } from "zod";

import { getAppContext, getSupabase } from "@/lib/session";
import {
  fetchTxn,
  fetchTxnPage,
  type TxnCursor,
  type TxnFilter,
  type TxnPage,
  type TxnRow,
} from "@/lib/transactions";

/** Server Actions for the signed-in household. RLS is the real guard; this only rejects signed-out calls. */
async function client() {
  const ctx = await getAppContext();
  if (!ctx.user || !ctx.my) throw new Error("not_authenticated");
  return getSupabase();
}

const uuid = z.guid();
const txnInput = z.object({
  kind: z.enum(["income", "expense", "transfer"]),
  amountMinor: z.bigint().positive(),
  occurredOn: z.iso.date(),
  walletId: uuid,
  memberId: uuid,
  toWalletId: uuid.nullable().optional(),
  categoryId: uuid.nullable().optional(),
  paymentMethod: z.enum(["upi", "cash", "card", "bank_transfer", "other"]).optional(),
  note: z.string().max(200).nullable().optional(),
});
export type TxnInputData = z.input<typeof txnInput>;

export interface LookupsData {
  wallets: Awaited<ReturnType<typeof listWallets>>;
  categories: Awaited<ReturnType<typeof listCategories>>;
  usage: [string, number][];
  members: Awaited<ReturnType<typeof listMembers>>;
}

/** Wallets, categories (+ usage counts) and members for the forms: one parallel fetch. */
export async function getLookupsAction(): Promise<LookupsData> {
  const c = await client();
  const [wallets, categories, usage, members] = await Promise.all([
    listWallets(c),
    listCategories(c),
    categoryUsageCounts(c),
    listMembers(c),
  ]);
  return { wallets, categories, usage: [...usage], members };
}

export async function createTransactionAction(input: TxnInputData): Promise<TxnRow> {
  const c = await client();
  const rec = await createTransaction(c, txnInput.parse(input));
  return fetchTxn(c, rec.id);
}

export async function updateTransactionAction(
  id: string,
  patch: Partial<TxnInputData>,
): Promise<TxnRow> {
  const c = await client();
  await updateTransaction(c, uuid.parse(id), txnInput.partial().parse(patch));
  return fetchTxn(c, id);
}

export async function deleteTransactionAction(id: string): Promise<void> {
  await softDeleteTransaction(await client(), uuid.parse(id));
}

export async function restoreTransactionAction(id: string): Promise<void> {
  await restoreTransaction(await client(), uuid.parse(id));
}

export async function loadMoreTransactionsAction(
  filter: TxnFilter,
  cursor: TxnCursor,
): Promise<TxnPage> {
  return fetchTxnPage(await client(), filter, cursor);
}
