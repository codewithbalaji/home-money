import {
  categoryUsageCounts,
  createTransaction,
  getTransaction,
  listCategories,
  listMembers,
  listWallets,
  restoreTransaction,
  softDeleteTransaction,
  type TransactionInput,
  updateTransaction,
} from "@home-money/backend/api";
import type { HomeMoneyClient } from "@home-money/backend/supabase";
import { toCategory } from "../data/mappers";
import type { MeSettings } from "../settings-map";
import type { Wallet } from "../types";
import type { QuickAddData, QuickAddInput, QuickAddRecord, QuickAddSource } from "./types";

const FREQUENCY_DAYS = 90;
const FREQUENCY_ROWS = 500;

/** Count category ids (nulls skipped): "my most used" for the Quick Add chips. */
export function countCategories(rows: { category_id: string | null }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) if (r.category_id) out[r.category_id] = (out[r.category_id] ?? 0) + 1;
  return out;
}

/**
 * My own category frequency (last 90 days) from `category_usage_counts` filtered to me. Falls back
 * to a client-side count of my newest rows when the RPC is unavailable, and to {} when both fail.
 */
export async function myCategoryFrequency(
  client: HomeMoneyClient,
  memberId: string,
  today = new Date(),
): Promise<Record<string, number>> {
  if (!memberId) return {};
  const since = new Date(today.getTime() - FREQUENCY_DAYS * 86_400_000).toISOString().slice(0, 10);
  try {
    const counts = await categoryUsageCounts(client, { since, memberId });
    return Object.fromEntries(counts);
  } catch {
    return scanFrequency(client, memberId, since);
  }
}

async function scanFrequency(
  client: HomeMoneyClient,
  memberId: string,
  since: string,
): Promise<Record<string, number>> {
  const { data, error } = await client
    .from("transactions")
    .select("category_id")
    .eq("member_id", memberId)
    .is("deleted_at", null)
    .not("category_id", "is", null)
    .gte("occurred_on", since)
    .order("occurred_on", { ascending: false })
    .limit(FREQUENCY_ROWS);
  return error ? {} : countCategories(data ?? []);
}

function toApi(input: QuickAddInput, me: MeSettings): TransactionInput {
  const transfer = input.kind === "transfer";
  const walletId = transfer ? input.fromWalletId : input.walletId;
  if (!walletId) throw new Error("wallet required");
  return {
    kind: input.kind,
    amountMinor: input.amountMinor,
    occurredOn: input.occurredOn,
    walletId,
    memberId: input.memberId,
    toWalletId: transfer ? input.toWalletId : null,
    categoryId: transfer ? null : input.categoryId,
    paymentMethod: input.paymentMethod ?? me.paymentMethod,
    note: input.note,
  };
}

/** Quick Add on the real backend. `sharedLabel` names wallets that belong to nobody. */
export function createApiQuickAddSource(
  client: HomeMoneyClient,
  me: MeSettings,
  sharedLabel = "Shared",
): QuickAddSource {
  return {
    async load(): Promise<QuickAddData> {
      const [categories, wallets, members, frequency] = await Promise.all([
        listCategories(client),
        listWallets(client),
        listMembers(client),
        myCategoryFrequency(client, me.memberId ?? ""),
      ]);
      const names = new Map(members.map((m) => [m.id, m.displayName]));
      const myId = me.memberId ?? "";
      // Mine first, then the rest (any family wallet can be a Move source or target).
      const sorted = [...wallets].sort(
        (a, b) => Number(b.memberId === myId) - Number(a.memberId === myId),
      );
      const mine = sorted.filter((w) => w.memberId === myId);
      const defaultWallet =
        sorted.find((w) => w.id === me.defaultWalletId) ??
        mine.find((w) => w.kind === "bank") ??
        mine[0] ??
        sorted[0];
      return {
        categories: categories.map(toCategory),
        wallets: sorted.map(
          (w): Wallet => ({
            id: w.id,
            name: w.name,
            ownerName: (w.memberId && names.get(w.memberId)) || sharedLabel,
          }),
        ),
        members: members
          .filter((m) => m.isActive)
          .map((m) => ({ id: m.id, name: m.displayName, emoji: m.avatarEmoji })),
        frequency,
        defaults: {
          memberId: myId,
          walletId: defaultWallet?.id ?? "",
          paymentMethod: me.paymentMethod,
        },
        requireNoteAboveMinor: me.requireNoteAboveMinor,
      };
    },
    // `id` makes the insert idempotent (first write wins), so a queued replay never duplicates.
    async save(input, id) {
      const created = await createTransaction(client, {
        ...toApi(input, me),
        ...(id ? { id } : {}),
      });
      return { id: created.id };
    },
    async get(id): Promise<QuickAddRecord> {
      const r = await getTransaction(client, id);
      const transfer = r.kind === "transfer";
      return {
        id: r.id,
        kind: r.kind,
        amountMinor: r.amountMinor,
        memberId: r.memberId,
        occurredOn: r.occurredOn,
        note: r.note,
        categoryId: r.categoryId,
        walletId: transfer ? null : r.walletId,
        fromWalletId: transfer ? r.walletId : null,
        toWalletId: r.toWalletId,
        paymentMethod: r.paymentMethod,
      };
    },
    async update(id, input) {
      await updateTransaction(client, id, toApi(input, me));
    },
    remove: (id) => softDeleteTransaction(client, id),
    restore: (id) => restoreTransaction(client, id),
  };
}
