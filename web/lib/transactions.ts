import { escapeLike } from "@home-money/backend/api";
import type { HomeMoneyClient, PaymentMethod, TxnKind } from "@home-money/backend/supabase";

/** Page size for the Transactions list and CSV export paging. */
export const TXN_PAGE_SIZE = 50;

const COLUMNS = `
  id, kind, amount_minor, occurred_on, note, payment_method, wallet_id, to_wallet_id, category_id, member_id,
  category:categories(name, icon, group_key),
  wallet:wallets!transactions_household_id_wallet_id_fkey(name),
  to_wallet:wallets!transactions_household_id_to_wallet_id_fkey(name),
  member:members!transactions_household_id_member_id_fkey(display_name, avatar_emoji)
` as const;

/** Plain-JSON row (safe to pass from Server to Client Components). Amounts are minor units. */
export interface TxnRow {
  id: string;
  kind: TxnKind;
  amountMinor: number;
  occurredOn: string;
  note: string | null;
  paymentMethod: PaymentMethod;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  memberId: string;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryGroup: string | null;
  walletName: string | null;
  toWalletName: string | null;
  memberName: string;
  memberEmoji: string | null;
}

export interface TxnFilter {
  from?: string;
  to?: string;
  kind?: TxnKind;
  memberId?: string;
  categoryId?: string;
  walletId?: string;
  q?: string;
}

export interface TxnCursor {
  occurredOn: string;
  id: string;
}

export interface TxnPage {
  items: TxnRow[];
  nextCursor: TxnCursor | null;
}

interface Raw {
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
  category: { name: string; icon: string; group_key: string } | null;
  wallet: { name: string } | null;
  to_wallet: { name: string } | null;
  member: { display_name: string; avatar_emoji: string | null } | null;
}

export function mapRaw(r: Raw): TxnRow {
  return {
    id: r.id,
    kind: r.kind,
    amountMinor: r.amount_minor,
    occurredOn: r.occurred_on,
    note: r.note,
    paymentMethod: r.payment_method,
    walletId: r.wallet_id,
    toWalletId: r.to_wallet_id,
    categoryId: r.category_id,
    memberId: r.member_id,
    categoryName: r.category?.name ?? null,
    categoryIcon: r.category?.icon ?? null,
    categoryGroup: r.category?.group_key ?? null,
    walletName: r.wallet?.name ?? null,
    toWalletName: r.to_wallet?.name ?? null,
    memberName: r.member?.display_name ?? "",
    memberEmoji: r.member?.avatar_emoji ?? null,
  };
}

/**
 * Newest first, keyset pagination on (occurred_on, id). Like `listTransactions` in the api package
 * plus a note search (`q`, same escaping as the api's `q` filter). Kept as its own query because the list needs
 * member avatar emoji and a variable page size (CSV export), which the api list does not expose. Works with the server and browser clients.
 */
export async function fetchTxnPage(
  client: HomeMoneyClient,
  f: TxnFilter,
  cursor?: TxnCursor | null,
  size = TXN_PAGE_SIZE,
): Promise<TxnPage> {
  let q = client.from("transactions").select(COLUMNS).is("deleted_at", null);
  if (f.from) q = q.gte("occurred_on", f.from);
  if (f.to) q = q.lte("occurred_on", f.to);
  if (f.kind) q = q.eq("kind", f.kind);
  if (f.memberId) q = q.eq("member_id", f.memberId);
  if (f.categoryId) q = q.eq("category_id", f.categoryId);
  if (f.walletId) q = q.eq("wallet_id", f.walletId);
  if (f.q?.trim()) q = q.ilike("note", `%${escapeLike(f.q.trim())}%`);
  if (cursor) {
    q = q.or(
      `occurred_on.lt.${cursor.occurredOn},and(occurred_on.eq.${cursor.occurredOn},id.lt.${cursor.id})`,
    );
  }
  const { data, error } = await q
    .order("occurred_on", { ascending: false })
    .order("id", { ascending: false })
    .limit(size + 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Raw[];
  const items = rows.slice(0, size).map(mapRaw);
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: rows.length > size && last ? { occurredOn: last.occurredOn, id: last.id } : null,
  };
}

/** One row by id (after create/update), same shape as list rows. */
export async function fetchTxn(client: HomeMoneyClient, id: string): Promise<TxnRow> {
  const { data, error } = await client.from("transactions").select(COLUMNS).eq("id", id).single();
  if (error) throw new Error(error.message);
  return mapRaw(data as unknown as Raw);
}

/** URL state -> query filter. `period` is the already-resolved date range. */
export function filterFromParams(p: {
  range?: { start: string; end: string };
  member?: string | null;
  category?: string | null;
  wallet?: string | null;
  kind?: TxnKind | null;
  q?: string | null;
}): TxnFilter {
  return {
    from: p.range?.start,
    to: p.range?.end,
    memberId: p.member || undefined,
    categoryId: p.category || undefined,
    walletId: p.wallet || undefined,
    kind: p.kind || undefined,
    q: p.q?.trim() || undefined,
  };
}
