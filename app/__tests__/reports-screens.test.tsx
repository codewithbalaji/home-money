import { todayIn } from "@home-money/backend/dates";
import { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import Report from "../app/(tabs)/report";
import { AssetSheet } from "../components/settings/asset-sheet";
import { BalanceCheckSheet } from "../components/settings/balance-check-sheet";
import { txKeys } from "../lib/data/optimistic";
import { planKeys } from "../lib/data/report-hooks";
import { monthsRange, trendRange } from "../lib/data/trend";
import { KEYS } from "../lib/settings-screens/hooks";
import { renderWithProviders } from "./test-utils";

const mockApi = {
  recordBalanceCheck: jest.fn(),
  adjustBalanceCheck: jest.fn(),
  balanceCheckGaps: jest.fn(),
};
jest.mock("@home-money/backend/api", () => ({
  ...jest.requireActual("@home-money/backend/api"),
  recordBalanceCheck: (...a: unknown[]) => mockApi.recordBalanceCheck(...a),
  adjustBalanceCheck: (...a: unknown[]) => mockApi.adjustBalanceCheck(...a),
  balanceCheckGaps: (...a: unknown[]) => mockApi.balanceCheckGaps(...a),
}));
jest.mock("../lib/settings-screens/client", () => ({ api: () => ({}) }));
jest.mock("../lib/supabase", () => ({ getSupabase: () => ({}) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

beforeEach(() => {
  for (const f of Object.values(mockApi)) f.mockReset();
  mockApi.balanceCheckGaps.mockResolvedValue([]);
});

describe("balance check sheet", () => {
  it("shows expected vs actual and the gap, then books it in one tap", async () => {
    mockApi.recordBalanceCheck.mockResolvedValue({
      checkId: "chk1",
      expectedMinor: 200000n,
      actualMinor: 170000n,
      gapMinor: 30000n,
    });
    mockApi.adjustBalanceCheck.mockResolvedValue("tx1");
    await renderWithProviders(
      <BalanceCheckSheet
        visible
        wallets={[{ id: "w1", name: "Cash" }]}
        currency="INR"
        onClose={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText(/Balance in your bank/), "1,700");
    await fireEvent.press(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByTestId("check-gap")).toHaveTextContent(/₹300 unlogged/);
    expect(mockApi.recordBalanceCheck).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ walletId: "w1", actualMinor: 170000n }),
    );
    expect(screen.getByText("₹2,000")).toBeTruthy();
    expect(screen.getByText("₹1,700")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Book as Unlogged spend" }));
    await waitFor(() =>
      expect(mockApi.adjustBalanceCheck).toHaveBeenCalledWith(expect.anything(), "chk1"),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Book as Unlogged spend" })).toBeNull(),
    );
  });

  it("offers no booking when there is extra money", async () => {
    mockApi.recordBalanceCheck.mockResolvedValue({
      checkId: "chk2",
      expectedMinor: 100000n,
      actualMinor: 110000n,
      gapMinor: -10000n,
    });
    await renderWithProviders(
      <BalanceCheckSheet
        visible
        wallets={[{ id: "w1", name: "Cash" }]}
        currency="INR"
        onClose={jest.fn()}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText(/Balance in your bank/), "1100");
    await fireEvent.press(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByTestId("check-gap")).toHaveTextContent(/₹100 extra/);
    expect(screen.queryByRole("button", { name: "Book as Unlogged spend" })).toBeNull();
  });

  it("lists past checks for the wallet", async () => {
    mockApi.balanceCheckGaps.mockResolvedValue([
      {
        checkId: "old",
        walletId: "w1",
        walletName: "Cash",
        memberId: null,
        checkedOn: "2026-11-20",
        expectedMinor: 50000n,
        actualMinor: 40000n,
        gapMinor: 10000n,
        resolution: "adjusted",
        adjustmentTransactionId: "tx",
      },
    ]);
    await renderWithProviders(
      <BalanceCheckSheet
        visible
        wallets={[{ id: "w1", name: "Cash" }]}
        currency="INR"
        onClose={jest.fn()}
      />,
    );
    expect(await screen.findByTestId("check-history")).toBeTruthy();
    expect(screen.getByText(/₹100 unlogged · Booked/)).toBeTruthy();
  });
});

describe("asset sheet", () => {
  it("previews the gold value live from the household unit and rate", async () => {
    const onSave = jest.fn();
    await renderWithProviders(
      <AssetSheet
        visible
        asset={null}
        unit="sovereign"
        currency="INR"
        rates={{ rate22k: 600000n, rate24k: 650000n }}
        onSave={onSave}
        onClose={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Gold" }));
    expect(screen.getByTestId("gold-preview")).toHaveTextContent(/Set the gold rate/);
    await fireEvent.changeText(screen.getByLabelText("Quantity (Sovereign (8 g))"), "5");
    expect(screen.getByTestId("gold-preview")).toHaveTextContent(/40.000 g · about ₹2,40,000/);
    await fireEvent.changeText(screen.getByLabelText("Name"), "Chain");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "gold",
        goldGrams: "40.000",
        goldPurity: 22,
        valueMinor: 24000000n,
      }),
    );
  });
});

describe("Report trend + net worth", () => {
  it("shows the trend bars with a text table, and net worth = assets - debts", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
    });
    const today = todayIn("Asia/Kolkata");
    const r = trendRange(today, 1);
    const month = today.slice(0, 7);
    client.setQueryData(
      [...txKeys.all, "cashflow", r.from, r.to, "all"],
      [
        {
          month: `${month}-01`,
          incomeMinor: 7000000n,
          expenseMinor: 5000000n,
          fixedExpenseMinor: 0n,
          everydayExpenseMinor: 5000000n,
          netMinor: 2000000n,
        },
      ],
    );
    const nr = monthsRange(today);
    const p = (m: string, assets: bigint, debts: bigint) => ({
      month: m,
      propertyMinor: assets,
      goldMinor: 0n,
      savingsMinor: 0n,
      investmentMinor: 0n,
      vehicleMinor: 0n,
      otherMinor: 0n,
      assetsMinor: assets,
      debtsMinor: debts,
      netMinor: assets - debts,
    });
    client.setQueryData(
      [...planKeys.netWorth, nr.from, nr.to],
      [p(`${nr.from}`, 9000000n, 3000000n), p(`${month}-01`, 10000000n, 2500000n)],
    );
    client.setQueryData(KEYS.members, []);
    client.setQueryData(planKeys.assets, []);
    await renderWithProviders(<Report />, { client });
    await fireEvent.press(screen.getByRole("tab", { name: "Trend" }));
    expect(screen.getByTestId("trend-chart").props.accessibilityLabel).toMatch(
      /in ₹70,000, out ₹50,000, net \+/,
    );
    expect(screen.getByTestId("trend-table")).toBeTruthy();
    expect(screen.getByTestId("net-worth-net")).toHaveTextContent("₹75,000");
    expect(screen.getByText("₹1,00,000 assets − ₹25,000 debts")).toBeTruthy();
  });
});
