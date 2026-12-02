import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import Plan from "../app/(tabs)/plan/index";
import { DueBadge } from "../components/due-badge";
import { MarkPaidSheet } from "../components/plan/mark-paid-sheet";
import { renderWithProviders } from "./test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "11111111-1111-4111-8111-111111111111" }));
jest.mock("../lib/supabase", () => ({ getSupabase: () => ({}) }));

jest.mock("@home-money/backend/api", () => ({
  debtProgress: jest.fn(),
  upcomingBills: jest.fn(),
  budgetVsActual: jest.fn(),
  listBudgets: jest.fn(),
  goalProgress: jest.fn(),
  listCategories: jest.fn(),
  listWallets: jest.fn(),
  listMembers: jest.fn(),
  listAssets: jest.fn(),
  markBillPaid: jest.fn(),
}));
const api = jest.requireMock("@home-money/backend/api");

const debt = {
  debtId: "d-home",
  kind: "home_loan",
  name: "Home loan",
  lender: null,
  status: "active",
  principalMinor: 200_000_000n,
  outstandingMinor: 100_000_000n,
  paidMinor: 100_000_000n,
  paidPct: 50,
  interestRateBps: 1050,
  emiMinor: 2_500_000n,
  tenureMonths: 120,
  interestPaidFyMinor: 0n,
  interestPaidTotalMinor: 0n,
  remainingMonths: 60,
  estPayoffOn: null,
  startOn: "2024-01-01",
  dueOn: null,
  auctionOn: null,
  daysToAuction: null,
  pledgedAssetId: null,
  pledgedAssetName: null,
};
const gold = {
  ...debt,
  debtId: "d-gold",
  kind: "gold_loan",
  name: "Gold loan",
  paidPct: 47,
  daysToAuction: 12,
  auctionOn: "2026-12-13",
};

beforeEach(() => {
  jest.clearAllMocks();
  api.debtProgress.mockResolvedValue([debt, gold]);
  api.upcomingBills.mockResolvedValue([
    {
      kind: "bill",
      itemId: "b-eb",
      name: "EB bill",
      dueOn: "2026-12-03",
      daysLeft: 2,
      amountMinor: 320_000n,
      isAmountVariable: true,
      remindDaysBefore: 3,
      categoryId: "c1",
      walletId: null,
      debtId: null,
    },
  ]);
  api.budgetVsActual.mockResolvedValue([
    {
      categoryId: "c-g",
      categoryName: "Grocery",
      icon: "x",
      groupKey: "food",
      limitMinor: 1_200_000n,
      actualMinor: 1_040_000n,
      remainingMinor: 160_000n,
      pctUsed: 86.7,
    },
  ]);
  api.listBudgets.mockResolvedValue([]);
  api.goalProgress.mockResolvedValue([
    {
      goalId: "g1",
      name: "Emergency fund",
      status: "active",
      targetMinor: 10_000_000n,
      savedMinor: 2_500_000n,
      remainingMinor: 7_500_000n,
      pct: 25,
      targetOn: null,
      daysLeft: null,
      monthlyNeededMinor: null,
      debtId: null,
      isReached: false,
    },
  ]);
  api.listCategories.mockResolvedValue([]);
  api.listMembers.mockResolvedValue([{ id: "m-mom", displayName: "Mom" }]);
  api.listAssets.mockResolvedValue([]);
  api.listWallets.mockResolvedValue([
    {
      id: "w1",
      memberId: "m-mom",
      name: "UPI",
      kind: "bank",
      openingBalanceMinor: 0n,
      isArchived: false,
    },
  ]);
});

describe("DueBadge", () => {
  it("renders text for each tone, never color alone", async () => {
    await renderWithProviders(<DueBadge kind="bill" daysLeft={-2} />);
    expect(screen.getByText("Overdue by 2 days")).toBeTruthy();
  });
  it("auction badge shows days left", async () => {
    await renderWithProviders(<DueBadge kind="auction" daysLeft={12} />);
    expect(screen.getByText("Auction in 12 days")).toBeTruthy();
  });
});

describe("Plan overview", () => {
  it("renders loans, bills, budgets and goals from the data", async () => {
    await renderWithProviders(<Plan />);
    expect(await screen.findByText("Home loan")).toBeTruthy();
    expect(screen.getByText("Gold loan")).toBeTruthy();
    expect(screen.getByText("Auction in 12 days")).toBeTruthy();
    expect(await screen.findByText("EB bill")).toBeTruthy();
    expect(screen.getByText("Due in 2 days")).toBeTruthy();
    expect(await screen.findByText("Grocery")).toBeTruthy();
    expect(screen.getByText("87% used, nearly at the limit")).toBeTruthy();
    expect(await screen.findByText("Emergency fund")).toBeTruthy();
    for (const s of ["Loans", "Bills & EMIs", "Budgets", "Goals"])
      expect(screen.getByText(s)).toBeTruthy();
    expect(screen.getAllByText("See all")).toHaveLength(4);
  });
});

describe("Mark paid sheet", () => {
  it("prefills the EMI split from the balance and rate, then submits it", async () => {
    api.markBillPaid.mockResolvedValue({
      transactionId: "t1",
      nextDueOn: "2027-02-01",
      isActive: true,
    });
    api.debtProgress.mockResolvedValue([debt]);
    const onClose = jest.fn();
    await renderWithProviders(
      <MarkPaidSheet
        bill={{
          id: "b-emi",
          name: "Home EMI",
          amountMinor: 2_500_000n,
          isAmountVariable: false,
          walletId: null,
          debtId: "d-home",
        }}
        onClose={onClose}
      />,
    );
    // 10,00,000 x 10.5% / 12 = 8,750 interest; the rest is principal.
    await waitFor(() => expect(screen.getByLabelText("Interest").props.value).toBe("8750.00"));
    expect(screen.getByLabelText("Principal").props.value).toBe("16250.00");

    fireEvent.changeText(screen.getByLabelText("Interest"), "9000.50");
    await waitFor(() => expect(screen.getByLabelText("Principal").props.value).toBe("15999.50"));

    await waitFor(() =>
      expect(screen.getByLabelText("Mark as paid").props.accessibilityState.disabled).toBe(false),
    );
    fireEvent.press(screen.getByLabelText("Mark as paid"));
    await waitFor(() => expect(api.markBillPaid).toHaveBeenCalled());
    const [, billId, opts] = api.markBillPaid.mock.calls[0];
    expect(billId).toBe("b-emi");
    expect(opts).toMatchObject({
      amountMinor: 2_500_000n,
      interestMinor: 900_050n,
      principalMinor: 1_599_950n,
      walletId: "w1",
      // client uuid: a queue replay reuses it, so the server applies the payment once
      transactionId: "11111111-1111-4111-8111-111111111111",
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("blocks saving when the interest is more than the amount", async () => {
    api.debtProgress.mockResolvedValue([debt]);
    await renderWithProviders(
      <MarkPaidSheet
        bill={{
          id: "b-emi",
          name: "Home EMI",
          amountMinor: 2_500_000n,
          isAmountVariable: false,
          walletId: "w1",
          debtId: "d-home",
        }}
        onClose={jest.fn()}
      />,
    );
    await waitFor(() => expect(screen.getByLabelText("Interest").props.value).toBe("8750.00"));
    fireEvent.changeText(screen.getByLabelText("Interest"), "30000");
    expect(await screen.findByText("These add up to more than the amount.")).toBeTruthy();
    expect(screen.getByLabelText("Mark as paid").props.accessibilityState.disabled).toBe(true);
  });
});
