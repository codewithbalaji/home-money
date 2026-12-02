import { todayIn } from "@home-money/backend/dates";
import { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen } from "@testing-library/react-native";
import Home from "../app/(tabs)/index";
import EditTransaction from "../app/transaction/[id]";
import { txKeys } from "../lib/data/optimistic";
import { currentCycle, shiftCycle } from "../lib/data/period";
import { planKeys } from "../lib/data/report-hooks";
import type { TransactionItem } from "../lib/types";
import { renderWithProviders } from "./test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: "t1" }),
}));
jest.mock("../lib/quick-add/source", () => ({
  QUICK_ADD_IS_MOCK: false,
  useQuickAddSource: () => require("../lib/quick-add/mock-source").mockQuickAddSource,
}));

const TZ = "Asia/Kolkata";
const summary = (income: bigint, expense: bigint) => ({
  incomeMinor: income,
  expenseMinor: expense,
  netMinor: income - expense,
  transfersMinor: 0n,
  txnCount: 3,
  transferCount: 0,
});

function seededClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
  });
  const today = todayIn(TZ);
  const cycle = currentCycle(today, 1);
  const previous = shiftCycle(cycle, -1, 1);
  client.setQueryData(txKeys.summary(cycle.start, cycle.end, "m-mom"), summary(7400000n, 5160000n));
  client.setQueryData(
    txKeys.summary(previous.start, previous.end, "m-mom"),
    summary(7000000n, 4940000n),
  );
  const rows: TransactionItem[] = [
    {
      id: "t1",
      kind: "expense",
      amountMinor: 125000n,
      category: {
        id: "c",
        name: "Grocery",
        icon: "shopping-basket",
        color: "cat-food",
        kind: "expense",
      },
      note: null,
      memberName: "Mom",
      walletLabel: "UPI",
      occurredOn: today,
      memberId: "m-mom",
    },
  ];
  client.setQueryData(txKeys.today(today, "m-mom"), rows);
  const bill = (n: number, daysLeft: number) => ({
    kind: "bill" as const,
    itemId: `b${n}`,
    name: `Bill ${n}`,
    dueOn: today,
    daysLeft,
    amountMinor: 100000n,
    isAmountVariable: false,
    remindDaysBefore: 1,
    categoryId: null,
    walletId: null,
    debtId: null,
  });
  client.setQueryData(planKeys.upcoming(7), [bill(1, 5), bill(2, -1), bill(3, 2), bill(4, 3)]);
  return client;
}

describe("Home", () => {
  it("renders left this month, in/out and today's rows from cached data, with no spinner", async () => {
    await renderWithProviders(<Home />, { client: seededClient(), me: { displayName: "Mom" } });
    expect(await screen.findByText("Left this month")).toBeTruthy();
    expect(screen.getByText("₹22,400")).toBeTruthy();
    expect(screen.getByText(/↑ ₹1,800 more than/)).toBeTruthy();
    expect(screen.getByLabelText("+₹74,000, income")).toBeTruthy();
    expect(screen.getByLabelText("−₹51,600, expense")).toBeTruthy();
    expect(await screen.findByText("Grocery")).toBeTruthy();
    expect(screen.queryByText("Loading")).toBeNull();
  });

  it("shows at most 3 due-soon items (soonest first) with DueBadge, linking to Plan bills", async () => {
    await renderWithProviders(<Home />, { client: seededClient() });
    expect(await screen.findByText("Due soon")).toBeTruthy();
    expect(screen.getByText("Bill 2")).toBeTruthy();
    expect(screen.getByText("Overdue by 1 day")).toBeTruthy();
    expect(screen.getByText("Due in 2 days")).toBeTruthy();
    expect(screen.getByText("Bill 4")).toBeTruthy();
    expect(screen.queryByText("Bill 1")).toBeNull(); // 4th, furthest out
    await fireEvent.press(screen.getByLabelText("Bill 2"));
    expect(mockPush).toHaveBeenCalledWith("/plan/bills");
  });

  it("has a Me / Family toggle and an All link to History", async () => {
    await renderWithProviders(<Home />, { client: seededClient() });
    expect(screen.getByRole("tab", { name: "Me" }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole("tab", { name: "Family" }));
    expect(screen.getByRole("tab", { name: "Family" }).props.accessibilityState.selected).toBe(
      true,
    );
    await fireEvent.press(screen.getByRole("link", { name: /All transactions/ }));
    expect(mockPush).toHaveBeenCalledWith("/history");
  });
});

describe("Edit transaction", () => {
  it("prefills amount, category, note and offers Delete", async () => {
    await renderWithProviders(<EditTransaction />);
    expect(await screen.findByDisplayValue("Evening tea")).toBeTruthy();
    expect(screen.getAllByText("₹150").length).toBeGreaterThan(0);
    expect(screen.getByTestId("category-c-snacks").props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });
});
