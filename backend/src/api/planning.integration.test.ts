import { beforeAll, describe, expect, it } from "vitest";
import type { HomeMoneyClient } from "../supabase";
import {
  ApiError,
  addManagedMember,
  adjustBalanceCheck,
  balanceCheckGaps,
  budgetVsActual,
  cashflowSeries,
  createAsset,
  createBill,
  createDebt,
  createGoal,
  createHousehold,
  createTransaction,
  debtOutstandingSeries,
  debtProgress,
  deleteBudget,
  exportHousehold,
  getDebt,
  getMyContext,
  goalProgress,
  incomeBySource,
  listAssets,
  listAssetValuations,
  listBills,
  listBudgets,
  listCategories,
  listDebtPayments,
  listDebts,
  listGoals,
  listMembers,
  listTransactions,
  listWallets,
  markBillPaid,
  memberCategoryMatrix,
  netWorthSeries,
  pivotYear,
  recordBalanceCheck,
  recordDebtPayment,
  registerPushToken,
  restoreTransaction,
  softDeleteTransaction,
  unregisterPushToken,
  upcomingBills,
  updateAsset,
  updateDebt,
  updateGoldRate,
  updateHousehold,
  upsertBudget,
  walletBalances,
} from "./index";
import { newUser, signInAs } from "./integration-utils";

// household-local "today" (the seed is relative to Asia/Kolkata)
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const monthStart = `${today.slice(0, 8)}01`;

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

/** A brand-new household (admin) with its default wallets/categories. */
async function freshHousehold() {
  const u = await newUser("plan");
  await createHousehold(u.client, {
    name: "Plan Home",
    countryCode: "IN",
    currencyCode: "INR",
    timezone: "Asia/Kolkata",
    locale: "en-IN",
    fyStartMonth: 4,
    weekStart: 1,
    displayName: "Planner",
  });
  const ctx = await getMyContext(u.client);
  const wallets = await listWallets(u.client);
  const bank = wallets.find((w) => w.name === "Bank (UPI)");
  const cash = wallets.find((w) => w.name === "Cash");
  if (!ctx || !bank || !cash) throw new Error("fixture");
  const cats = await listCategories(u.client);
  const cat = (name: string, kind: "income" | "expense" = "expense") => {
    const c = cats.find((x) => x.name === name && x.kind === kind);
    if (!c) throw new Error(`category ${name}`);
    return c.id;
  };
  return { ...u, member: ctx.member, bank, cash, cat };
}

describe("seed household: Phase 2/3 data (read-only)", () => {
  let lakshmi: HomeMoneyClient;
  beforeAll(async () => {
    lakshmi = await signInAs("lakshmi@example.com");
  });

  it("has the example debts with a pledged gold asset and an auction date", async () => {
    const progress = await debtProgress(lakshmi);
    const names = progress.map((d) => d.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "Home loan",
        "Gold loan - chain",
        "Phone EMI",
        "Friend loan - Kumar",
      ]),
    );
    const gold = progress.find((d) => d.name === "Gold loan - chain");
    expect(gold?.pledgedAssetName).toContain("Gold chain");
    expect(gold?.daysToAuction).toBeGreaterThanOrEqual(40);
    expect(gold?.daysToAuction).toBeLessThanOrEqual(46);
    const home = progress.find((d) => d.name === "Home loan");
    expect(home?.principalMinor).toBe(250_000_000n);
    expect(home?.interestRateBps).toBe(850);
    expect(home?.paidMinor).toBeGreaterThan(0n);
    expect(typeof home?.outstandingMinor).toBe("bigint");
    expect(home?.remainingMonths).toBeGreaterThan(200);
  });

  it("lists debts, bills, assets, goals and budgets", async () => {
    expect((await listDebts(lakshmi)).length).toBe(4);
    const bills = await listBills(lakshmi);
    expect(bills.map((b) => b.name)).toEqual(
      expect.arrayContaining(["EB bill (electricity)", "WiFi", "Home loan EMI"]),
    );
    expect(bills.find((b) => b.name.startsWith("EB"))?.frequency).toBe("bimonthly");
    expect(bills.find((b) => b.name.startsWith("EB"))?.isAmountVariable).toBe(true);
    const assets = await listAssets(lakshmi);
    expect(assets.map((a) => a.kind).sort()).toEqual(["gold", "gold", "property", "savings"]);
    expect(assets.find((a) => a.name.startsWith("Gold chain"))?.status).toBe("pledged");
    expect((await listGoals(lakshmi)).length).toBe(2);
    expect((await listBudgets(lakshmi, monthStart)).length).toBeGreaterThan(0);
  });

  it("lists a debt's payment history with splits", async () => {
    const home = (await listDebts(lakshmi)).find((d) => d.kind === "home_loan");
    if (!home) throw new Error("home loan");
    const payments = await listDebtPayments(lakshmi, home.id);
    expect(payments.length).toBeGreaterThanOrEqual(2);
    for (const p of payments) {
      expect(p.principalMinor + p.interestMinor).toBe(p.amountMinor);
      expect(p.interestMinor).toBeGreaterThan(0n);
    }
    expect(home.outstandingMinor).toBe(
      home.principalMinor - payments.reduce((s, p) => s + p.principalMinor, 0n),
    );
  });

  it("upcoming bills include bills and the gold-loan dates", async () => {
    const items = await upcomingBills(lakshmi, 60);
    expect(items.some((i) => i.kind === "bill")).toBe(true);
    expect(items.some((i) => i.kind === "auction")).toBe(true);
    for (let i = 1; i < items.length; i++) {
      expect(
        (items[i] as { dueOn: string }).dueOn >= (items[i - 1] as { dueOn: string }).dueOn,
      ).toBe(true);
    }
  });

  it("has a balance check with an unlogged gap", async () => {
    const gaps = await balanceCheckGaps(lakshmi, { from: "2000-01-01", to: today });
    expect(gaps.length).toBe(3);
    expect(gaps.filter((g) => g.gapMinor > 0n).length).toBe(1);
    expect(gaps.find((g) => g.gapMinor > 0n)?.gapMinor).toBe(30_000n);
  });

  it("reports: net worth, budget vs actual, goal progress, income, matrix, pivot", async () => {
    const last = (await netWorthSeries(lakshmi, { from: today, to: today }))[0];
    expect(last?.assetsMinor).toBeGreaterThan(0n);
    expect(last?.goldMinor).toBe(28_800_000n + 17_280_000n);
    expect(last?.netMinor).toBe((last?.assetsMinor ?? 0n) - (last?.debtsMinor ?? 0n));

    const budgets = await budgetVsActual(lakshmi, { from: monthStart, to: today });
    expect(budgets.length).toBeGreaterThan(0);
    expect(budgets.every((b) => b.limitMinor > 0n)).toBe(true);

    const goals = await goalProgress(lakshmi);
    expect(goals.find((g) => g.name.startsWith("Emergency"))?.pct).toBe(50);

    const from = "2000-01-01";
    const income = await incomeBySource(lakshmi, { from: `${today.slice(0, 4)}-01-01`, to: today });
    expect(income.length).toBeGreaterThan(0);
    const matrix = await memberCategoryMatrix(lakshmi, { from, to: today });
    expect(matrix.some((c) => c.displayName === "Arun")).toBe(true);
    const pivot = await pivotYear(lakshmi, `${Number(today.slice(0, 4)) - 1}-04-01`);
    for (const r of pivot) expect(r.monthTotalsMinor).toHaveLength(12);

    const series = await debtOutstandingSeries(lakshmi, { from: "2026-01-01", to: today });
    expect(series.some((p) => p.debtName === "Home loan")).toBe(true);
  });

  it("export_household returns every section", async () => {
    const dump = await exportHousehold(lakshmi);
    expect(dump.schema_version).toBe(1);
    expect(dump.household.name).toBe("Example Family");
    expect(dump.debts).toHaveLength(4);
    expect(dump.transactions.length).toBeGreaterThan(300);
    expect(dump).not.toHaveProperty("invites");
  });

  it("members cannot update the gold rate; admin only", async () => {
    const ravi = await signInAs("ravi@example.com");
    await expectApiError(updateGoldRate(ravi, { rate22kMinorPerG: 1n }), "not_admin");
  });
});

describe("planning flows on a fresh household", () => {
  it("bills: mark paid advances the due date (31st -> Feb clamp) and creates the expense", async () => {
    const h = await freshHousehold();
    const bill = await createBill(h.client, {
      name: "EB",
      categoryId: h.cat("Electricity"),
      amountMinor: 200_000n,
      isAmountVariable: true,
      frequency: "bimonthly",
      dueDay: 31,
      nextDueOn: "2026-12-31",
      defaultWalletId: h.bank.id,
    });
    const r = await markBillPaid(h.client, bill.id, {
      amountMinor: 213_300n,
      occurredOn: "2026-12-30",
    });
    expect(r.nextDueOn).toBe("2027-02-28");
    expect(r.isActive).toBe(true);
    const txns = await listTransactions(h.client);
    const t = txns.items.find((x) => x.id === r.transactionId);
    expect(t?.amountMinor).toBe(213_300n);
    expect(t?.billId).toBe(bill.id);
    expect((await listBills(h.client))[0]?.nextDueOn).toBe("2027-02-28");

    const once = await createBill(h.client, {
      name: "Once",
      categoryId: h.cat("Other"),
      amountMinor: 1_000n,
      frequency: "once",
      dueDay: 10,
      nextDueOn: today,
    });
    await markBillPaid(h.client, once.id, { walletId: h.cash.id });
    expect(await listBills(h.client, { includeInactive: true })).toHaveLength(2);
    expect(await listBills(h.client)).toHaveLength(1);
    await expectApiError(markBillPaid(h.client, once.id, { walletId: h.cash.id }), "bill_inactive");
    await expectApiError(
      markBillPaid(h.client, "00000000-0000-4000-8000-000000000999"),
      "not_found",
    );
  });

  it("idempotent replay: markBillPaid / recordDebtPayment with the same transactionId change nothing", async () => {
    const h = await freshHousehold();
    const bill = await createBill(h.client, {
      name: "Rent",
      categoryId: h.cat("Other"),
      amountMinor: 10_000n,
      frequency: "monthly",
      dueDay: 5,
      nextDueOn: "2026-12-05",
      defaultWalletId: h.bank.id,
    });
    const transactionId = randomUUID();
    const first = await markBillPaid(h.client, bill.id, { transactionId });
    const replay = await markBillPaid(h.client, bill.id, { transactionId });
    expect(first.transactionId).toBe(transactionId);
    expect(replay).toEqual(first);
    expect((await listBills(h.client))[0]?.nextDueOn).toBe("2027-01-05");
    const billTxns = (await listTransactions(h.client)).items.filter((t) => t.billId === bill.id);
    expect(billTxns).toHaveLength(1);

    const debt = await createDebt(h.client, {
      kind: "friend",
      name: "Friend",
      principalMinor: 100_000n,
    });
    const payId = randomUUID();
    const pay = {
      debtId: debt.id,
      walletId: h.bank.id,
      amountMinor: 10_000n,
      principalMinor: 10_000n,
      interestMinor: 0n,
      transactionId: payId,
    };
    expect(await recordDebtPayment(h.client, pay)).toBe(payId);
    expect(await recordDebtPayment(h.client, pay)).toBe(payId);
    expect(await listDebtPayments(h.client, debt.id)).toHaveLength(1);
    expect((await getDebt(h.client, debt.id)).outstandingMinor).toBe(90_000n);
  });

  it("debts: EMI bill splits interest/principal; soft delete/restore moves the balance; payoff closes", async () => {
    const h = await freshHousehold();
    const debt = await createDebt(h.client, {
      kind: "home_loan",
      name: "Loan",
      principalMinor: 1_200_000n,
      interestRateBps: 1200,
      emiMinor: 50_000n,
      startOn: "2026-01-01",
    });
    expect(debt.outstandingMinor).toBe(1_200_000n);
    const bill = await createBill(h.client, {
      name: "EMI",
      categoryId: h.cat("Home loan EMI"),
      amountMinor: 50_000n,
      frequency: "monthly",
      dueDay: 5,
      nextDueOn: "2026-12-05",
      defaultWalletId: h.bank.id,
      debtId: debt.id,
    });
    const paid = await markBillPaid(h.client, bill.id, { occurredOn: "2026-12-05" });
    const [p1] = await listDebtPayments(h.client, debt.id);
    expect(p1?.interestMinor).toBe(12_000n);
    expect(p1?.principalMinor).toBe(38_000n);
    expect((await getDebt(h.client, debt.id)).outstandingMinor).toBe(1_162_000n);

    await softDeleteTransaction(h.client, paid.transactionId);
    expect((await getDebt(h.client, debt.id)).outstandingMinor).toBe(1_200_000n);
    expect(await listDebtPayments(h.client, debt.id)).toHaveLength(0);
    await restoreTransaction(h.client, paid.transactionId);
    expect((await getDebt(h.client, debt.id)).outstandingMinor).toBe(1_162_000n);

    await expectApiError(
      recordDebtPayment(h.client, {
        debtId: debt.id,
        walletId: h.bank.id,
        amountMinor: 100n,
        principalMinor: 50n,
        interestMinor: 40n,
      }),
      "invalid_split",
    );
    await expectApiError(
      recordDebtPayment(h.client, {
        debtId: debt.id,
        walletId: h.bank.id,
        amountMinor: 5_000_000n,
        principalMinor: 5_000_000n,
        interestMinor: 0n,
      }),
      "principal_exceeds_outstanding",
    );

    await recordDebtPayment(h.client, {
      debtId: debt.id,
      walletId: h.bank.id,
      amountMinor: 1_162_000n,
      principalMinor: 1_162_000n,
      interestMinor: 0n,
      occurredOn: "2026-12-20",
    });
    expect((await getDebt(h.client, debt.id)).status).toBe("closed");
    await expectApiError(
      recordDebtPayment(h.client, {
        debtId: debt.id,
        walletId: h.bank.id,
        amountMinor: 1n,
        principalMinor: 1n,
        interestMinor: 0n,
      }),
      "debt_closed",
    );
    const [prog] = await debtProgress(h.client);
    expect(prog?.paidPct).toBe(100);
    // manual adjustment reopens
    const reopened = await updateDebt(h.client, debt.id, { outstandingMinor: 10_000n });
    expect(reopened.status).toBe("active");
  });

  it("balance check: gap, adjust to Unlogged spend, wallet balance matches", async () => {
    const h = await freshHousehold();
    await createTransaction(h.client, {
      kind: "income",
      amountMinor: 500_000n,
      occurredOn: "2026-01-05",
      walletId: h.bank.id,
      memberId: h.member.id,
      categoryId: h.cat("Salary", "income"),
    });
    const check = await recordBalanceCheck(h.client, {
      walletId: h.bank.id,
      checkedOn: "2026-01-31",
      actualMinor: 480_000n,
    });
    expect(check.expectedMinor).toBe(500_000n);
    expect(check.gapMinor).toBe(20_000n);
    await adjustBalanceCheck(h.client, check.checkId);
    await expectApiError(adjustBalanceCheck(h.client, check.checkId), "already_adjusted");
    const bal = await walletBalances(h.client, "2026-01-31");
    expect(bal.find((w) => w.walletId === h.bank.id)?.balanceMinor).toBe(480_000n);
    const [gap] = await balanceCheckGaps(h.client, { from: "2026-01-01", to: "2026-01-31" });
    expect(gap?.resolution).toBe("adjusted");
    expect(gap?.adjustmentTransactionId).not.toBeNull();
    const over = await recordBalanceCheck(h.client, {
      walletId: h.cash.id,
      checkedOn: "2026-01-31",
      actualMinor: 100n,
    });
    expect(over.gapMinor).toBe(-100n);
    await expectApiError(adjustBalanceCheck(h.client, over.checkId), "no_gap");
  });

  it("assets and gold: valuations history, update_gold_rate recomputes (admin)", async () => {
    const h = await freshHousehold();
    const flat = await createAsset(h.client, {
      kind: "property",
      name: "Flat",
      valueMinor: 4_500_000n,
    });
    const chain = await createAsset(h.client, {
      kind: "gold",
      name: "Chain",
      goldGrams: "8",
      goldPurity: 22,
    });
    expect(chain.valueMinor).toBe(0n); // no gold rate yet
    expect(chain.goldGrams).toBe("8.000");
    expect(
      await updateGoldRate(h.client, { rate22kMinorPerG: 700_000n, rate24kMinorPerG: 760_000n }),
    ).toBe(1);
    const assets = await listAssets(h.client);
    expect(assets.find((a) => a.name === "Chain")?.valueMinor).toBe(5_600_000n);
    const ctx = await getMyContext(h.client);
    expect(ctx?.settings.gold_rate_22k_minor_per_g).toBe(700_000n);
    await updateAsset(h.client, flat.id, { valueMinor: 4_800_000n });
    const vals = await listAssetValuations(h.client, flat.id);
    expect(vals.at(-1)?.valueMinor).toBe(4_800_000n);
    const nw = await netWorthSeries(h.client, { from: today, to: today });
    expect(nw[0]?.assetsMinor).toBe(4_800_000n + 5_600_000n);
    expect(nw[0]?.netMinor).toBe(nw[0]?.assetsMinor);
  });

  it("budgets and goals", async () => {
    const h = await freshHousehold();
    const grocery = h.cat("Grocery");
    await upsertBudget(h.client, { categoryId: grocery, month: monthStart, limitMinor: 500_000n });
    const again = await upsertBudget(h.client, {
      categoryId: grocery,
      month: monthStart,
      limitMinor: 600_000n,
    });
    expect(await listBudgets(h.client, monthStart)).toHaveLength(1);
    await createTransaction(h.client, {
      kind: "expense",
      amountMinor: 150_000n,
      occurredOn: today,
      walletId: h.bank.id,
      memberId: h.member.id,
      categoryId: grocery,
    });
    const [row] = await budgetVsActual(h.client, { from: monthStart, to: today });
    expect(row?.limitMinor).toBe(600_000n);
    expect(row?.actualMinor).toBe(150_000n);
    expect(row?.pctUsed).toBe(25);
    await deleteBudget(h.client, again.id);
    expect(await budgetVsActual(h.client, { from: monthStart, to: today })).toHaveLength(0);

    const debt = await createDebt(h.client, {
      kind: "personal_loan",
      name: "D",
      principalMinor: 1_000_000n,
    });
    await createGoal(h.client, { name: "Save", targetMinor: 1_000_000n, savedMinor: 250_000n });
    await createGoal(h.client, { name: "Clear", targetMinor: 1_000_000n, debtId: debt.id });
    await recordDebtPayment(h.client, {
      debtId: debt.id,
      walletId: h.bank.id,
      amountMinor: 400_000n,
      principalMinor: 400_000n,
      interestMinor: 0n,
    });
    const gp = await goalProgress(h.client);
    expect(gp.find((g) => g.name === "Save")?.pct).toBe(25);
    expect(gp.find((g) => g.name === "Clear")?.savedMinor).toBe(400_000n);
  });

  it("push tokens: register, take over, unregister", async () => {
    const h = await freshHousehold();
    const token = `ExponentPushToken[${Date.now()}abcdef]`;
    const id1 = await registerPushToken(h.client, token, "android");
    expect(await registerPushToken(h.client, token, "android")).toBe(id1); // refresh
    await expectApiError(registerPushToken(h.client, "x", "android"), "constraint_violation");
    await unregisterPushToken(h.client, token);
  });

  it("last admin cannot step down; managed members get preferences; cashflow honors the cycle", async () => {
    const h = await freshHousehold();
    await expectApiError(
      (async () => {
        const { error } = await h.client
          .from("members")
          .update({ role: "member" })
          .eq("id", h.member.id);
        if (error) throw (await import("./errors")).toApiError(error);
      })(),
      "last_admin",
    );
    await addManagedMember(h.client, "Granny");
    const members = await listMembers(h.client);
    const granny = members.find((m) => m.displayName === "Granny");
    const { data } = await h.client
      .from("member_preferences")
      .select("member_id")
      .eq("member_id", granny?.id ?? "");
    expect(data).toHaveLength(1);

    const ctx = await getMyContext(h.client);
    if (!ctx) throw new Error("ctx");
    await createTransaction(h.client, {
      kind: "expense",
      amountMinor: 10_000n,
      occurredOn: "2026-01-04",
      walletId: h.bank.id,
      memberId: h.member.id,
      categoryId: h.cat("Grocery"),
    });
    await createTransaction(h.client, {
      kind: "expense",
      amountMinor: 20_000n,
      occurredOn: "2026-01-05",
      walletId: h.bank.id,
      memberId: h.member.id,
      categoryId: h.cat("Grocery"),
    });
    const f = { from: "2025-12-05", to: "2026-02-04" };
    expect(
      (await cashflowSeries(h.client, { ...f, cycleStartDay: 1 })).map((m) => m.expenseMinor),
    ).toEqual([0n, 30_000n, 0n]);
    expect(
      (await cashflowSeries(h.client, { ...f, cycleStartDay: 5 })).map((m) => m.expenseMinor),
    ).toEqual([10_000n, 20_000n]);
    await updateHousehold(h.client, ctx.household.id, { cycleStartDay: 5 });
    expect((await cashflowSeries(h.client, f)).map((m) => m.expenseMinor)).toEqual([
      10_000n,
      20_000n,
    ]);
  });
});
