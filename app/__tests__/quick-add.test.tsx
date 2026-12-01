import { fireEvent, screen } from "@testing-library/react-native";
import QuickAdd from "../app/add";
import {
  amountMinor,
  canSave,
  digitsFromMinor,
  formFromRecord,
  type QuickAddForm,
  toInput,
} from "../lib/quick-add/form";
import { renderWithProviders } from "./test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
// Tests use the in-memory source; the app uses the real api source.
jest.mock("../lib/quick-add/source", () => ({
  QUICK_ADD_IS_MOCK: false,
  useQuickAddSource: () => require("../lib/quick-add/mock-source").mockQuickAddSource,
}));

import { mockQuickAddSource } from "../lib/quick-add/mock-source";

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

describe("paise round trip (edit keeps 149.50)", () => {
  const record = {
    id: "t1",
    kind: "expense" as const,
    amountMinor: 14950n,
    memberId: "m-mom",
    occurredOn: "2026-12-01",
    note: null,
    categoryId: "c-snacks",
    walletId: "w-mom-upi",
    fromWalletId: null,
    toWalletId: null,
  };
  it("prefills the exact amount and saves it back unchanged", () => {
    const form = formFromRecord(record, "INR");
    expect(form.digits).toBe("149.50");
    expect(toInput(form, "INR").amountMinor).toBe(14950n);
  });
  it("whole amounts have no fraction; sub-rupee amounts keep the leading zero", () => {
    expect(digitsFromMinor(15000n, "INR")).toBe("150");
    expect(digitsFromMinor(50n, "INR")).toBe("0.50");
    expect(digitsFromMinor(5n, "INR")).toBe("0.05");
    expect(digitsFromMinor(150n, "JPY")).toBe("150");
  });
  it("a trailing . counts as no fraction and zero amounts cannot be saved", () => {
    expect(amountMinor("149.", "INR")).toBe(14900n);
    expect(canSave({ ...base, digits: "0." })).toBe(false);
    expect(canSave({ ...base, digits: "0.00" })).toBe(false);
    expect(canSave({ ...base, digits: "0.05" })).toBe(true);
  });
});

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
  it("enforces the household note-above rule", () => {
    const rule = { currency: "INR", requireNoteAboveMinor: 100000n };
    const big = { ...base, digits: "1000" };
    expect(canSave(big, rule)).toBe(false);
    expect(canSave({ ...big, note: "TV" }, rule)).toBe(true);
    expect(canSave(base, rule)).toBe(true); // 150 is below the limit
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

  it("rolls back a failed save: the entry comes back with a No internet message", async () => {
    const spy = jest
      .spyOn(mockQuickAddSource, "save")
      .mockRejectedValueOnce(new TypeError("Network request failed"));
    await renderWithProviders(<QuickAdd />);
    const chip = await screen.findByTestId("category-c-snacks");
    for (const k of ["1", "5", "0"]) await fireEvent.press(screen.getByLabelText(k));
    await fireEvent.press(chip);
    await fireEvent.press(screen.getByRole("button", { name: "Save ₹150" }));
    expect((await screen.findAllByText("No internet — try again")).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Save ₹150" })).toBeTruthy(); // amount kept
    expect(screen.getByTestId("category-c-snacks").props.accessibilityState.selected).toBe(true);
    spy.mockRestore();
  });
});
