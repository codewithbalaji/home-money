import { describe, expect, it } from "vitest";
import type { HomeMoneyClient } from "../supabase";
import {
  ApiError,
  cancelHouseholdDeletion,
  createHousehold,
  createInvite,
  createTransaction,
  getAccountDeletionBlocker,
  getMyContext,
  joinHousehold,
  listCategories,
  listMembers,
  listTransactions,
  listWallets,
  requestHouseholdDeletion,
  updateMember,
} from "./index";
import { newUser } from "./integration-utils";

function randomUUID(): string {
  const h = () => Math.floor(Math.random() * 16).toString(16);
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, h);
}

async function expectApiError(p: Promise<unknown>, code: string) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).code).toBe(code);
}

async function newHousehold(name = "P4 Home") {
  const u = await newUser("p4");
  await createHousehold(u.client, {
    name,
    countryCode: "IN",
    currencyCode: "INR",
    timezone: "Asia/Kolkata",
    locale: "en-IN",
    fyStartMonth: 4,
    weekStart: 1,
    displayName: "Owner",
  });
  const ctx = await getMyContext(u.client);
  if (!ctx) throw new Error("no context");
  return { ...u, memberId: ctx.member.id };
}

async function baseInput(client: HomeMoneyClient, memberId: string) {
  const wallet = (await listWallets(client))[0];
  const category = (await listCategories(client, { kind: "expense" }))[0];
  if (!wallet || !category) throw new Error("missing wallet/category");
  return {
    kind: "expense" as const,
    amountMinor: 12_300n,
    occurredOn: "2026-01-15",
    walletId: wallet.id,
    memberId,
    categoryId: category.id,
  };
}

describe("listTransactions q", () => {
  it("searches notes case-insensitively, treats wildcards literally, keeps keyset paging", async () => {
    const h = await newHousehold();
    const base = await baseInput(h.client, h.memberId);
    await createTransaction(h.client, { ...base, note: "Masala Chai 50%" });
    await createTransaction(h.client, { ...base, note: "snake_case note" });
    await createTransaction(h.client, { ...base, note: "Dosa" });
    await createTransaction(h.client, { ...base, note: null });

    const find = async (q: string) =>
      (await listTransactions(h.client, { q })).items.map((t) => t.note);
    expect(await find("chai")).toEqual(["Masala Chai 50%"]);
    expect(await find("CHAI")).toEqual(["Masala Chai 50%"]);
    expect(await find("%")).toEqual(["Masala Chai 50%"]);
    expect(await find("_")).toEqual(["snake_case note"]);
    expect(await find("e_c")).toEqual(["snake_case note"]);
    expect(await find("\\")).toEqual([]);
    expect(await find("nomatch")).toEqual([]);
    expect((await find("a")).sort()).toEqual(["Dosa", "Masala Chai 50%", "snake_case note"]);
    expect((await listTransactions(h.client, { q: "   " })).items).toHaveLength(4);

    // keyset paging still works with a filter: 60 matching rows -> 50 + 10
    for (let i = 0; i < 56; i++) await createTransaction(h.client, { ...base, note: `bulk ${i}` });
    const p1 = await listTransactions(h.client, { q: "bulk" });
    expect(p1.items).toHaveLength(50);
    expect(p1.nextCursor).not.toBeNull();
    const p2 = await listTransactions(h.client, { q: "bulk" }, p1.nextCursor);
    expect(p2.items).toHaveLength(6);
    expect(p2.nextCursor).toBeNull();
  });
});

describe("createTransaction with a client id", () => {
  it("is idempotent and respects RLS", async () => {
    const h = await newHousehold();
    const base = await baseInput(h.client, h.memberId);
    const id = randomUUID();
    const first = await createTransaction(h.client, { ...base, id, note: "once" });
    expect(first.id).toBe(id);
    const again = await createTransaction(h.client, { ...base, id, note: "retry" });
    expect(again.id).toBe(id);
    expect(again.note).toBe("once"); // the first write wins; the retry does not duplicate
    expect((await listTransactions(h.client)).items.filter((t) => t.id === id)).toHaveLength(1);

    // another household cannot see or overwrite it
    const other = await newHousehold("Other P4");
    const otherBase = await baseInput(other.client, other.memberId);
    await expectApiError(createTransaction(other.client, { ...otherBase, id }), "not_found");
    expect((await createTransaction(h.client, { ...base, note: "no id" })).id).not.toBe(id);
  });
});

describe("updateMember", () => {
  it("edits display fields, gates role changes, protects the last admin", async () => {
    const admin = await newHousehold();
    const joiner = await newUser("p4m");
    await joinHousehold(joiner.client, await createInvite(admin.client), "Joiner");
    const members = await listMembers(admin.client);
    const joinerId = members.find((m) => m.displayName === "Joiner")?.id as string;

    const edited = await updateMember(admin.client, joinerId, {
      displayName: "Joiner 2",
      avatarEmoji: "🙂",
      color: "cat-gold",
    });
    expect(edited).toMatchObject({ displayName: "Joiner 2", avatarEmoji: "🙂", color: "cat-gold" });

    // a member edits themself but cannot change their role / active flag
    expect((await updateMember(joiner.client, joinerId, { color: "cat-home" })).color).toBe(
      "cat-home",
    );
    await expectApiError(updateMember(joiner.client, joinerId, { role: "admin" }), "not_admin");
    await expectApiError(updateMember(joiner.client, joinerId, { isActive: false }), "not_admin");
    // ... and cannot edit others
    await expectApiError(
      updateMember(joiner.client, admin.memberId, { displayName: "Hacked" }),
      "not_found",
    );

    // last admin
    await expectApiError(
      updateMember(admin.client, admin.memberId, { role: "member" }),
      "last_admin",
    );
    await expectApiError(
      updateMember(admin.client, admin.memberId, { isActive: false }),
      "last_admin",
    );
    expect((await updateMember(admin.client, joinerId, { role: "admin" })).role).toBe("admin");
    expect((await updateMember(admin.client, admin.memberId, { role: "member" })).role).toBe(
      "member",
    );
  });
});

describe("account + household deletion", () => {
  it("reports the last-admin blocker", async () => {
    const admin = await newHousehold();
    expect(await getAccountDeletionBlocker(admin.client)).toBeNull(); // alone
    const joiner = await newUser("p4b");
    await joinHousehold(joiner.client, await createInvite(admin.client), "Joiner");
    expect(await getAccountDeletionBlocker(admin.client)).toBe("last_admin");
    expect(await getAccountDeletionBlocker(joiner.client)).toBeNull();
  });

  it("requests and cancels household deletion (admin, exact name)", async () => {
    const admin = await newHousehold("Delete Me");
    const joiner = await newUser("p4d");
    await joinHousehold(joiner.client, await createInvite(admin.client), "Joiner");
    await expectApiError(requestHouseholdDeletion(admin.client, "delete me"), "name_mismatch");
    await expectApiError(requestHouseholdDeletion(joiner.client, "Delete Me"), "not_admin");
    expect((await getMyContext(admin.client))?.deletionRequestedAt).toBeNull();
    const at = await requestHouseholdDeletion(admin.client, "Delete Me");
    expect(Date.parse(at)).toBeLessThanOrEqual(Date.now() + 1000);
    expect((await getMyContext(joiner.client))?.deletionRequestedAt).toBe(at);
    await expectApiError(cancelHouseholdDeletion(joiner.client), "not_admin");
    await cancelHouseholdDeletion(admin.client);
    expect((await getMyContext(admin.client))?.deletionRequestedAt).toBeNull();
  });
});
