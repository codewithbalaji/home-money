import { beforeAll, describe, expect, it } from "vitest";
import type { HomeMoneyClient } from "../supabase";
import {
  ApiError,
  addManagedMember,
  cashflowSeries,
  categoryBreakdown,
  categoryUsageCounts,
  createCategory,
  createHousehold,
  createInvite,
  createTransaction,
  createWallet,
  dailySpend,
  getMyContext,
  getTransaction,
  joinHousehold,
  listCategories,
  listMembers,
  listTransactions,
  listWallets,
  memberBreakdown,
  periodSummary,
  restoreTransaction,
  softDeleteTransaction,
  updateCategory,
  updateHousehold,
  updateHouseholdSettings,
  updateMyPreferences,
  updateTransaction,
  updateWallet,
  walletBalances,
} from "./index";
import { newAnonClient, newUser, signInAs } from "./integration-utils";

// household-local "today" (the seed is relative to Asia/Kolkata)
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const longAgo = "2000-01-01";

async function expectApiError(p: Promise<unknown>, code: string) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).code).toBe(code);
}

describe("seed household (Example Family)", () => {
  let lakshmi: HomeMoneyClient;
  beforeAll(async () => {
    lakshmi = await signInAs("lakshmi@example.com");
  });

  it("getMyContext returns household, settings, member and preferences in one call", async () => {
    const ctx = await getMyContext(lakshmi);
    expect(ctx?.household.name).toBe("Example Family");
    expect(ctx?.member.role).toBe("admin");
    expect(ctx?.settings.gold_unit).toBe("sovereign");
    expect(ctx?.settings.gold_rate_22k_minor_per_g).toBe(720_000n); // seeded Phase 2 gold rate
    expect(ctx?.preferences?.number_system).toBe("indian");
  });

  it("lists wallets, categories, members", async () => {
    expect((await listWallets(lakshmi)).length).toBeGreaterThanOrEqual(9);
    const wallets = await listWallets(lakshmi);
    expect(typeof wallets[0]?.openingBalanceMinor).toBe("bigint");
    expect(await listCategories(lakshmi, { kind: "income" })).toHaveLength(6);
    expect(await listCategories(lakshmi, { kind: "expense" })).toHaveLength(28);
    const members = await listMembers(lakshmi);
    expect(members.map((m) => m.displayName).sort()).toEqual([
      "Arun",
      "Lakshmi",
      "Paati",
      "Priya",
      "Ravi",
    ]);
    expect(members.find((m) => m.displayName === "Paati")?.hasLogin).toBe(false);
  });

  it("paginates transactions by keyset, newest first, with embedded names and bigint amounts", async () => {
    const p1 = await listTransactions(lakshmi);
    expect(p1.items).toHaveLength(50);
    expect(p1.nextCursor).not.toBeNull();
    const first = p1.items[0];
    expect(typeof first?.amountMinor).toBe("bigint");
    expect(first?.wallet?.name).toBeTruthy();
    expect(first?.member?.display_name).toBeTruthy();
    const p2 = await listTransactions(lakshmi, {}, p1.nextCursor);
    const ids1 = new Set(p1.items.map((t) => t.id));
    expect(p2.items.some((t) => ids1.has(t.id))).toBe(false);
    const last1 = p1.items[49];
    const first2 = p2.items[0];
    expect(first2 && last1 && first2.occurredOn <= last1.occurredOn).toBe(true);
    const all = [...p1.items, ...p2.items];
    for (let i = 1; i < all.length; i++) {
      expect(`${all[i - 1]?.occurredOn}` >= `${all[i]?.occurredOn}`).toBe(true);
    }
  });

  it("filters transactions", async () => {
    const page = await listTransactions(lakshmi, { kind: "transfer" });
    expect(page.items.length).toBeGreaterThan(0);
    for (const t of page.items) {
      expect(t.kind).toBe("transfer");
      expect(t.toWallet?.name).toBeTruthy();
      expect(t.categoryId).toBeNull();
    }
  });

  it("report RPCs return bigint and agree with each other", async () => {
    const f = { from: longAgo, to: today };
    const s = await periodSummary(lakshmi, f);
    expect(typeof s.incomeMinor).toBe("bigint");
    expect(s.expenseMinor).toBeGreaterThan(0n);
    expect(s.netMinor).toBe(s.incomeMinor - s.expenseMinor);
    expect(s.transferCount).toBeGreaterThan(0);

    const cats = await categoryBreakdown(lakshmi, f);
    const expenseSum = cats
      .filter((c) => c.kind === "expense")
      .reduce((a, c) => a + c.amountMinor, 0n);
    expect(expenseSum).toBe(s.expenseMinor);

    const members = await memberBreakdown(lakshmi, f);
    expect(members.reduce((a, m) => a + m.expenseMinor, 0n)).toBe(s.expenseMinor);

    const days = await dailySpend(lakshmi, f);
    expect(days.reduce((a, d) => a + d.totalMinor, 0n)).toBe(s.expenseMinor);

    const months = await cashflowSeries(lakshmi, { from: "2026-01-01", to: today });
    expect(months.length).toBeGreaterThan(0);
    for (const m of months) {
      expect(m.fixedExpenseMinor + m.everydayExpenseMinor).toBe(m.expenseMinor);
      expect(m.incomeMinor - m.expenseMinor).toBe(m.netMinor);
    }

    // wallets: sum(balance) = sum(opening) + income - expense (transfers net to zero)
    const balances = await walletBalances(lakshmi);
    const opening = balances.reduce((a, w) => a + w.openingBalanceMinor, 0n);
    expect(balances.reduce((a, w) => a + w.balanceMinor, 0n)).toBe(opening + s.netMinor);
  });

  it("wallet and member filters narrow reports", async () => {
    const members = await listMembers(lakshmi);
    const priya = members.find((m) => m.displayName === "Priya");
    const all = await periodSummary(lakshmi, { from: longAgo, to: today });
    const only = await periodSummary(lakshmi, {
      from: longAgo,
      to: today,
      memberIds: priya ? [priya.id] : [],
    });
    expect(only.expenseMinor).toBeLessThan(all.expenseMinor);
    expect(only.expenseMinor).toBeGreaterThan(0n);
  });

  it("categoryUsageCounts orders data for most-frequent chips", async () => {
    const counts = await categoryUsageCounts(lakshmi);
    expect(counts.size).toBeGreaterThan(5);
    expect([...counts.values()].every((n) => n > 0)).toBe(true);
  });

  it("categoryUsageCounts can be limited to one member (and keeps the string form)", async () => {
    const all = await categoryUsageCounts(lakshmi, { since: longAgo });
    const priya = (await listMembers(lakshmi)).find((m) => m.displayName === "Priya");
    const mine = await categoryUsageCounts(lakshmi, { since: longAgo, memberId: priya?.id });
    const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
    expect(sum(mine)).toBeGreaterThan(0);
    expect(sum(mine)).toBeLessThan(sum(all));
    expect(sum(await categoryUsageCounts(lakshmi, longAgo))).toBe(sum(all));
  });

  it("non-admin cannot create invites", async () => {
    const ravi = await signInAs("ravi@example.com");
    await expectApiError(createInvite(ravi), "not_admin");
  });

  it("anonymous clients get nothing", async () => {
    const anon = newAnonClient();
    await expectApiError(listTransactions(anon), "forbidden");
  });
});

describe("household lifecycle and writes (fresh users)", () => {
  it("creates a household, joins with an invite, and handles transactions", async () => {
    const admin = await newUser("admin");
    expect(await getMyContext(admin.client)).toBeNull();
    await createHousehold(admin.client, {
      name: "Test Home",
      countryCode: "IN",
      currencyCode: "INR",
      timezone: "Asia/Kolkata",
      locale: "en-IN",
      fyStartMonth: 4,
      weekStart: 1,
      displayName: "Tester",
    });
    const ctx = await getMyContext(admin.client);
    expect(ctx?.household.name).toBe("Test Home");
    await expectApiError(
      createHousehold(admin.client, {
        name: "Second",
        countryCode: "IN",
        currencyCode: "INR",
        timezone: "Asia/Kolkata",
        locale: "en-IN",
        fyStartMonth: 4,
        weekStart: 1,
        displayName: "Tester",
      }),
      "already_in_household",
    );

    // invite + join
    const code = await createInvite(admin.client);
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    const joiner = await newUser("member");
    await expectApiError(joinHousehold(joiner.client, "ZZZZZZ", "Joiner"), "invalid_invite_code");
    await joinHousehold(joiner.client, code, "Joiner");
    await expectApiError(createInvite(joiner.client), "not_admin");
    const another = await newUser("late");
    await expectApiError(joinHousehold(another.client, code, "Late"), "invite_used");
    expect((await listMembers(admin.client)).map((m) => m.displayName).sort()).toEqual([
      "Joiner",
      "Tester",
    ]);

    // managed member
    const managedId = await addManagedMember(admin.client, "Grandma");
    expect((await listMembers(admin.client)).find((m) => m.id === managedId)?.hasLogin).toBe(false);

    // transactions
    const c = admin.client;
    const [wallets, expenseCats, incomeCats] = await Promise.all([
      listWallets(c),
      listCategories(c, { kind: "expense" }),
      listCategories(c, { kind: "income" }),
    ]);
    const bank = wallets.find((w) => w.name === "Bank (UPI)");
    const cash = wallets.find((w) => w.name === "Cash" && w.memberId === ctx?.member.id);
    const grocery = expenseCats.find((x) => x.name === "Grocery");
    const salary = incomeCats.find((x) => x.name === "Salary");
    if (!bank || !cash || !grocery || !salary || !ctx) throw new Error("fixtures missing");

    const base = { occurredOn: today, walletId: bank.id, memberId: ctx.member.id };
    await createTransaction(c, {
      ...base,
      kind: "income",
      amountMinor: 100_000_00n,
      categoryId: salary.id,
    });
    const exp = await createTransaction(c, {
      ...base,
      kind: "expense",
      amountMinor: 1_250_50n,
      categoryId: grocery.id,
      note: "veg",
    });
    expect(exp.amountMinor).toBe(125050n);
    expect(exp.category?.name).toBe("Grocery");
    await createTransaction(c, {
      ...base,
      kind: "transfer",
      amountMinor: 500_00n,
      toWalletId: cash.id,
    });

    let s = await periodSummary(c, { from: today, to: today });
    expect(s.incomeMinor).toBe(10_000_000n);
    expect(s.expenseMinor).toBe(125050n);
    expect(s.transfersMinor).toBe(50000n);

    const upd = await updateTransaction(c, exp.id, { amountMinor: 200_00n, note: "edited" });
    expect(upd.amountMinor).toBe(20000n);
    expect((await getTransaction(c, exp.id)).note).toBe("edited");

    await softDeleteTransaction(c, exp.id);
    expect((await periodSummary(c, { from: today, to: today })).expenseMinor).toBe(0n);
    expect((await listTransactions(c)).items.some((t) => t.id === exp.id)).toBe(false);
    await restoreTransaction(c, exp.id);
    s = await periodSummary(c, { from: today, to: today });
    expect(s.expenseMinor).toBe(20000n);

    // balances after transfer
    const bal = await walletBalances(c);
    expect(bal.find((w) => w.walletId === cash.id)?.balanceMinor).toBe(50000n);
    expect(bal.find((w) => w.walletId === bank.id)?.balanceMinor).toBe(
      10_000_000n - 20000n - 50000n,
    );

    // errors
    await expectApiError(
      createTransaction(c, { ...base, kind: "expense", amountMinor: 0n, categoryId: grocery.id }),
      "constraint_violation",
    );
    await expectApiError(
      createTransaction(c, { ...base, kind: "transfer", amountMinor: 100n, toWalletId: bank.id }),
      "constraint_violation",
    );

    // isolation: the joiner sees the household's rows; an outsider sees none
    expect((await listTransactions(joiner.client)).items.length).toBe(3);
    const outsider = await newUser("outsider");
    await createHousehold(outsider.client, {
      name: "Outsider",
      countryCode: "US",
      currencyCode: "USD",
      timezone: "America/New_York",
      locale: "en-US",
      fyStartMonth: 1,
      weekStart: 0,
      displayName: "Out",
    });
    expect((await listTransactions(outsider.client)).items).toHaveLength(0);
    await expectApiError(getTransaction(outsider.client, exp.id), "not_found");

    // settings
    await expectApiError(
      updateHousehold(joiner.client, ctx.household.id, { name: "Hijack" }),
      "not_found",
    );
    await expectApiError(
      updateHousehold(c, ctx.household.id, { currencyCode: "USD" }),
      "currency_locked",
    );
    const renamed = await updateHousehold(c, ctx.household.id, {
      name: "Renamed",
      cycleStartDay: 25,
    });
    expect(renamed.name).toBe("Renamed");
    expect(renamed.cycle_start_day).toBe(25);
    const settings = await updateHouseholdSettings(c, ctx.household.id, {
      goldRate22kMinorPerG: 650_000n,
      requireNoteAboveMinor: 1_000_00n,
      personalSpendVisibility: "admins",
    });
    expect(settings.gold_rate_22k_minor_per_g).toBe(650000n);
    expect(settings.require_note_above_minor).toBe(100000n);
    const prefs = await updateMyPreferences(
      joiner.client,
      (await getMyContext(joiner.client))?.member.id ?? "",
      {
        theme: "dark",
        hide_amounts: true,
      },
    );
    expect(prefs.theme).toBe("dark");

    // wallet / category CRUD
    const w = await createWallet(c, {
      name: "Piggy",
      kind: "cash",
      memberId: ctx.member.id,
      openingBalanceMinor: 1000_00n,
    });
    expect(w.openingBalanceMinor).toBe(100000n);
    expect((await updateWallet(c, w.id, { isArchived: true })).isArchived).toBe(true);
    expect((await listWallets(c)).some((x) => x.id === w.id)).toBe(false);
    expect((await listWallets(c, { includeArchived: true })).some((x) => x.id === w.id)).toBe(true);
    const cat = await createCategory(c, {
      kind: "expense",
      name: "Pets",
      icon: "paw-print",
      groupKey: "other",
    });
    expect((await updateCategory(c, cat.id, { name: "Pet care" })).name).toBe("Pet care");
    await expectApiError(createCategory(c, { kind: "expense", name: "Grocery" }), "conflict");
  });
});
