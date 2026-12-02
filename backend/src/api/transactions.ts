import type { HomeMoneyClient, PaymentMethod, TxnKind, UpdateRow } from "../supabase";
import { toApiError, unwrap } from "./errors";
import { fromDb, toDb } from "./money";

export const PAGE_SIZE = 50;

// Explicit columns + embedded names (one round trip, no select('*')).
// Two FKs point at wallets and two at members, so embeds name the constraint.
const TXN_COLUMNS = `
  id, kind, amount_minor, occurred_on, note, payment_method,
  wallet_id, to_wallet_id, category_id, member_id, created_by, bill_id, debt_id, deleted_at,
  created_at, updated_at,
  category:categories(name, icon, group_key),
  wallet:wallets!transactions_household_id_wallet_id_fkey(name),
  to_wallet:wallets!transactions_household_id_to_wallet_id_fkey(name),
  member:members!transactions_household_id_member_id_fkey(display_name, color)
` as const;

export interface TransactionRecord {
  id: string;
  kind: TxnKind;
  amountMinor: bigint;
  occurredOn: string; // YYYY-MM-DD
  note: string | null;
  paymentMethod: PaymentMethod;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  memberId: string;
  createdBy: string;
  /** Set when the transaction paid a bill / a debt (see markBillPaid, recordDebtPayment). */
  billId: string | null;
  debtId: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: { name: string; icon: string; group_key: string } | null;
  wallet: { name: string } | null;
  toWallet: { name: string } | null;
  member: { display_name: string; color: string } | null;
}

interface RawTxn {
  id: string;
  kind: TxnKind;
  amount_minor: number;
  occurred_on: string;
  note: string | null;
  payment_method: PaymentMethod;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  member_id: string;
  created_by: string;
  bill_id: string | null;
  debt_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  category: TransactionRecord["category"];
  wallet: TransactionRecord["wallet"];
  to_wallet: TransactionRecord["toWallet"];
  member: TransactionRecord["member"];
}

function mapTxn(r: RawTxn): TransactionRecord {
  return {
    id: r.id,
    kind: r.kind,
    amountMinor: fromDb(r.amount_minor),
    occurredOn: r.occurred_on,
    note: r.note,
    paymentMethod: r.payment_method,
    walletId: r.wallet_id,
    toWalletId: r.to_wallet_id,
    categoryId: r.category_id,
    memberId: r.member_id,
    createdBy: r.created_by,
    billId: r.bill_id,
    debtId: r.debt_id,
    deletedAt: r.deleted_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    category: r.category,
    wallet: r.wallet,
    toWallet: r.to_wallet,
    member: r.member,
  };
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  kind?: TxnKind;
  walletIds?: string[];
  memberIds?: string[];
  categoryIds?: string[];
  /** Case-insensitive substring search in the note (wildcards in the text are matched literally). */
  q?: string;
}

/** Escape LIKE wildcards so user text is matched literally. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Keyset cursor: the (occurred_on, id) of the last row already shown. */
export interface TransactionCursor {
  occurredOn: string;
  id: string;
}

export interface TransactionPage {
  items: TransactionRecord[];
  /** Pass to the next call; null when there are no more rows. */
  nextCursor: TransactionCursor | null;
}

/** Newest first, 50 per page, keyset pagination (never offset). Soft-deleted rows are excluded. */
export async function listTransactions(
  client: HomeMoneyClient,
  filters: TransactionFilters = {},
  cursor?: TransactionCursor | null,
): Promise<TransactionPage> {
  let q = client.from("transactions").select(TXN_COLUMNS).is("deleted_at", null);
  if (filters.from) q = q.gte("occurred_on", filters.from);
  if (filters.to) q = q.lte("occurred_on", filters.to);
  if (filters.kind) q = q.eq("kind", filters.kind);
  if (filters.walletIds?.length) q = q.in("wallet_id", filters.walletIds);
  if (filters.memberIds?.length) q = q.in("member_id", filters.memberIds);
  if (filters.categoryIds?.length) q = q.in("category_id", filters.categoryIds);
  const needle = filters.q?.trim();
  if (needle) q = q.ilike("note", `%${escapeLike(needle)}%`);
  if (cursor) {
    q = q.or(
      `occurred_on.lt.${cursor.occurredOn},and(occurred_on.eq.${cursor.occurredOn},id.lt.${cursor.id})`,
    );
  }
  const rows = unwrap(
    await q
      .order("occurred_on", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE + 1),
  ) as unknown as RawTxn[];
  const hasMore = rows.length > PAGE_SIZE;
  const items = rows.slice(0, PAGE_SIZE).map(mapTxn);
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: hasMore && last ? { occurredOn: last.occurredOn, id: last.id } : null,
  };
}

export async function getTransaction(
  client: HomeMoneyClient,
  id: string,
): Promise<TransactionRecord> {
  const row = unwrap(
    await client.from("transactions").select(TXN_COLUMNS).eq("id", id).single(),
  ) as unknown as RawTxn;
  return mapTxn(row);
}

export interface TransactionInput {
  /**
   * Optional client-generated uuid. Makes createTransaction idempotent for offline retries: a
   * second call with the same id returns the existing row instead of failing.
   */
  id?: string;
  kind: TxnKind;
  amountMinor: bigint; // > 0, minor units
  occurredOn: string; // household-local date, YYYY-MM-DD
  walletId: string;
  memberId: string;
  /** Required for transfers, forbidden otherwise. */
  toWalletId?: string | null;
  /** Required for income/expense, forbidden for transfers. */
  categoryId?: string | null;
  paymentMethod?: PaymentMethod;
  note?: string | null;
}

export async function createTransaction(
  client: HomeMoneyClient,
  input: TransactionInput,
): Promise<TransactionRecord> {
  const row = {
    ...(input.id ? { id: input.id } : {}),
    kind: input.kind,
    amount_minor: toDb(input.amountMinor),
    occurred_on: input.occurredOn,
    wallet_id: input.walletId,
    member_id: input.memberId,
    to_wallet_id: input.toWalletId ?? null,
    category_id: input.categoryId ?? null,
    payment_method: input.paymentMethod,
    note: input.note ?? null,
  };
  if (input.id) {
    // insert ... on conflict (id) do nothing: RLS still checks the proposed row; the follow-up
    // read goes through RLS too, so another household's id is not_found, never leaked.
    const { error } = await client
      .from("transactions")
      .upsert(row, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw toApiError(error);
    return getTransaction(client, input.id);
  }
  const { data, error } = await client.from("transactions").insert(row).select("id").single();
  if (error) throw toApiError(error);
  return getTransaction(client, data.id);
}

export type TransactionPatch = Partial<TransactionInput>;

export async function updateTransaction(
  client: HomeMoneyClient,
  id: string,
  patch: TransactionPatch,
): Promise<TransactionRecord> {
  const update: UpdateRow<"transactions"> = {};
  if (patch.kind !== undefined) update.kind = patch.kind;
  if (patch.amountMinor !== undefined) update.amount_minor = toDb(patch.amountMinor);
  if (patch.occurredOn !== undefined) update.occurred_on = patch.occurredOn;
  if (patch.walletId !== undefined) update.wallet_id = patch.walletId;
  if (patch.memberId !== undefined) update.member_id = patch.memberId;
  if (patch.toWalletId !== undefined) update.to_wallet_id = patch.toWalletId;
  if (patch.categoryId !== undefined) update.category_id = patch.categoryId;
  if (patch.paymentMethod !== undefined) update.payment_method = patch.paymentMethod;
  if (patch.note !== undefined) update.note = patch.note;
  unwrap(await client.from("transactions").update(update).eq("id", id).select("id").single());
  return getTransaction(client, id);
}

/** Soft delete (sets deleted_at). Financial rows are never hard-deleted. */
export async function softDeleteTransaction(client: HomeMoneyClient, id: string): Promise<void> {
  unwrap(
    await client
      .from("transactions")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .select("id")
      .single(),
  );
}

/** Undo a soft delete. */
export async function restoreTransaction(client: HomeMoneyClient, id: string): Promise<void> {
  unwrap(
    await client
      .from("transactions")
      .update({ deleted_at: null })
      .eq("id", id)
      .select("id")
      .single(),
  );
}
