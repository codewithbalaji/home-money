import { fireEvent, screen } from "@testing-library/react-native";
import QuickAdd from "../app/add";
import { canSave, type QuickAddForm, toInput } from "../lib/quick-add/form";
import { renderWithProviders } from "./test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const base: QuickAddForm = {
  kind: "expense",
  digits: "150",
  categoryId: "c-snacks",
  walletId: "w-mom-upi",
  fromWalletId: null,
  toWalletId: null,
  memberId: "m-mom",
  occurredOn: "2026-12-01",
  note: "",
};

describe("quick add form rules", () => {
  it("needs amount > 0 and a category", () => {
    expect(canSave(base)).toBe(true);
    expect(canSave({ ...base, digits: "" })).toBe(false);
    expect(canSave({ ...base, categoryId: null })).toBe(false);
  });
  it("move needs two different wallets", () => {
    const move: QuickAddForm = {
      ...base,
      kind: "transfer",
      categoryId: null,
      fromWalletId: "a",
      toWalletId: "b",
    };
    expect(canSave(move)).toBe(true);
    expect(canSave({ ...move, toWalletId: "a" })).toBe(false);
  });
  it("converts the amount to minor units", () => {
    expect(toInput(base, "INR").amountMinor).toBe(15000n);
  });
});

describe("Quick Add screen", () => {
  it("keeps Save disabled until amount and category are set, then saves with an Undo toast", async () => {
    await renderWithProviders(<QuickAdd />);
    const chip = await screen.findByTestId("category-c-snacks");
    expect(screen.getByRole("button", { name: /^Save/ }).props.accessibilityState.disabled).toBe(
      true,
    );

    for (const k of ["1", "5", "0"]) await fireEvent.press(screen.getByLabelText(k));
    await fireEvent.press(chip);
    expect(screen.getAllByText("₹150").length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByRole("button", { name: "Save ₹150" }));
    expect(await screen.findByText("Added ₹150 · Snacks")).toBeTruthy();
    expect(screen.getByText("Undo")).toBeTruthy();
  });

  it("Move shows From/To wallet pickers instead of categories", async () => {
    await renderWithProviders(<QuickAdd />);
    await screen.findByTestId("category-c-snacks");
    await fireEvent.press(screen.getByRole("tab", { name: "Move" }));
    expect(screen.queryByTestId("category-c-snacks")).toBeNull();
    expect(screen.getByText("From")).toBeTruthy();
    expect(screen.getByText("To")).toBeTruthy();
  });
});
