import { createApiQuickAddSource } from "../lib/quick-add/api-source";
import { DEFAULT_ME } from "../lib/settings-map";

const mockApi = {
  listCategories: jest.fn(),
  listWallets: jest.fn(),
  listMembers: jest.fn(),
  createTransaction: jest.fn(),
  getTransaction: jest.fn(),
  updateTransaction: jest.fn(),
  softDeleteTransaction: jest.fn(),
  restoreTransaction: jest.fn(),
};
jest.mock("@home-money/backend/api", () => ({
  listCategories: (...a: unknown[]) => mockApi.listCategories(...a),
  listWallets: (...a: unknown[]) => mockApi.listWallets(...a),
  listMembers: (...a: unknown[]) => mockApi.listMembers(...a),
  createTransaction: (...a: unknown[]) => mockApi.createTransaction(...a),
  getTransaction: (...a: unknown[]) => mockApi.getTransaction(...a),
  updateTransaction: (...a: unknown[]) => mockApi.updateTransaction(...a),
  softDeleteTransaction: (...a: unknown[]) => mockApi.softDeleteTransaction(...a),
  restoreTransaction: (...a: unknown[]) => mockApi.restoreTransaction(...a),
}));

const eqCalls: [string, unknown][] = [];
const chain: Record<string, unknown> = {};
for (const m of ["select", "is", "not", "gte", "order"]) chain[m] = () => chain;
chain.eq = (col: string, val: unknown) => {
  eqCalls.push([col, val]);
  return chain;
};
chain.limit = () =>
  Promise.resolve({
    data: [{ category_id: "c1" }, { category_id: "c1" }, { category_id: "c2" }],
    error: null,
  });
const client = { from: () => chain } as never;
const me = { ...DEFAULT_ME, memberId: "m-me", paymentMethod: "upi" as const };

beforeEach(() => {
  for (const f of Object.values(mockApi)) f.mockReset();
  mockApi.listCategories.mockResolvedValue([
    {
      id: "c1",
      kind: "expense",
      name: "Snacks",
      groupKey: "food",
      icon: "coffee",
      sortOrder: 1,
      isSystem: true,
      isArchived: false,
    },
  ]);
  mockApi.listWallets.mockResolvedValue([
    {
      id: "w-dad",
      memberId: "m-dad",
      name: "Cash",
      kind: "cash",
      openingBalanceMinor: 0n,
      isArchived: false,
    },
    {
      id: "w-cash",
      memberId: "m-me",
      name: "Cash",
      kind: "cash",
      openingBalanceMinor: 0n,
      isArchived: false,
    },
    {
      id: "w-bank",
      memberId: "m-me",
      name: "Bank",
      kind: "bank",
      openingBalanceMinor: 0n,
      isArchived: false,
    },
    {
      id: "w-box",
      memberId: null,
      name: "Cash box",
      kind: "cash",
      openingBalanceMinor: 0n,
      isArchived: false,
    },
  ]);
  mockApi.listMembers.mockResolvedValue([
    {
      id: "m-me",
      displayName: "Mom",
      role: "admin",
      color: "x",
      avatarEmoji: null,
      isActive: true,
      hasLogin: true,
    },
    {
      id: "m-dad",
      displayName: "Dad",
      role: "member",
      color: "x",
      avatarEmoji: null,
      isActive: true,
      hasLogin: true,
    },
  ]);
  eqCalls.length = 0;
});

describe("api quick-add source", () => {
  it("maps categories, wallets (mine first), members, frequency and defaults", async () => {
    const data = await createApiQuickAddSource(client, me, "Shared").load();
    expect(data.categories[0]).toMatchObject({ id: "c1", color: "cat-food", kind: "expense" });
    expect(data.wallets.map((w) => w.id)).toEqual(["w-cash", "w-bank", "w-dad", "w-box"]);
    expect(data.wallets.find((w) => w.id === "w-box")?.ownerName).toBe("Shared");
    expect(data.wallets.find((w) => w.id === "w-dad")?.ownerName).toBe("Dad");
    expect(data.frequency).toEqual({ c1: 2, c2: 1 });
    expect(eqCalls).toContainEqual(["member_id", "m-me"]); // my frequency, not the family's
    // no preference -> my first bank wallet
    expect(data.defaults).toMatchObject({ memberId: "m-me", walletId: "w-bank" });
  });

  it("uses my default wallet preference when set", async () => {
    const data = await createApiQuickAddSource(client, { ...me, defaultWalletId: "w-cash" }).load();
    expect(data.defaults.walletId).toBe("w-cash");
  });

  it("saves an expense with my payment method", async () => {
    mockApi.createTransaction.mockResolvedValue({ id: "t1" });
    const res = await createApiQuickAddSource(client, me).save({
      kind: "expense",
      amountMinor: 15000n,
      memberId: "m-me",
      occurredOn: "2026-12-01",
      note: null,
      categoryId: "c1",
      walletId: "w-bank",
      fromWalletId: null,
      toWalletId: null,
    });
    expect(res).toEqual({ id: "t1" });
    expect(mockApi.createTransaction).toHaveBeenCalledWith(client, {
      kind: "expense",
      amountMinor: 15000n,
      occurredOn: "2026-12-01",
      walletId: "w-bank",
      memberId: "m-me",
      toWalletId: null,
      categoryId: "c1",
      paymentMethod: "upi",
      note: null,
    });
  });

  it("saves a move from -> to as a transfer without a category", async () => {
    mockApi.createTransaction.mockResolvedValue({ id: "t2" });
    await createApiQuickAddSource(client, me).save({
      kind: "transfer",
      amountMinor: 20000n,
      memberId: "m-me",
      occurredOn: "2026-12-01",
      note: null,
      categoryId: null,
      walletId: null,
      fromWalletId: "w-dad",
      toWalletId: "w-cash",
    });
    expect(mockApi.createTransaction.mock.calls[0]?.[1]).toMatchObject({
      kind: "transfer",
      walletId: "w-dad",
      toWalletId: "w-cash",
      categoryId: null,
    });
  });

  it("soft deletes and restores", async () => {
    const s = createApiQuickAddSource(client, me);
    await s.remove("t1");
    await s.restore("t1");
    expect(mockApi.softDeleteTransaction).toHaveBeenCalledWith(client, "t1");
    expect(mockApi.restoreTransaction).toHaveBeenCalledWith(client, "t1");
  });

  it("reads a transfer record back into form terms", async () => {
    mockApi.getTransaction.mockResolvedValue({
      id: "t3",
      kind: "transfer",
      amountMinor: 20000n,
      memberId: "m-me",
      occurredOn: "2026-12-01",
      note: null,
      categoryId: null,
      walletId: "w-dad",
      toWalletId: "w-cash",
      paymentMethod: "cash",
    });
    const rec = await createApiQuickAddSource(client, me).get("t3");
    expect(rec).toMatchObject({ fromWalletId: "w-dad", toWalletId: "w-cash", walletId: null });
  });
});
