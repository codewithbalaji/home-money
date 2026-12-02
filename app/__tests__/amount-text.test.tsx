import { screen } from "@testing-library/react-native";
import { AmountText } from "../components/amount-text";
import { renderWithProviders } from "./test-utils";

describe("AmountText", () => {
  it("shows a U+2212 minus for expenses", async () => {
    await renderWithProviders(<AmountText minor={125000n} kind="expense" />);
    expect(screen.getByText("−₹1,250")).toBeTruthy();
  });
  it("shows + and income colour for income", async () => {
    await renderWithProviders(<AmountText minor={3000000n} kind="income" />);
    const node = screen.getByText("+₹30,000");
    expect(node.props.className).toContain("text-income");
  });
  it("shows transfers unsigned and muted", async () => {
    await renderWithProviders(<AmountText minor={20000n} kind="transfer" />);
    const node = screen.getByText("₹200");
    expect(node.props.className).toContain("text-text-muted");
  });
  it("hides amounts when the preference is on", async () => {
    await renderWithProviders(<AmountText minor={125000n} kind="expense" />, { hideAmounts: true });
    expect(screen.getByText("₹ •••")).toBeTruthy();
    expect(screen.queryByText(/1,250/)).toBeNull();
  });
  it("lets a prop override the preference", async () => {
    await renderWithProviders(<AmountText minor={125000n} kind="expense" hidden />);
    expect(screen.getByText("₹ •••")).toBeTruthy();
  });
});
