import { screen } from "@testing-library/react-native";
import { CategoryPicker, orderByFrequency } from "../components/category-picker";
import type { Category } from "../lib/types";
import { renderWithProviders } from "./test-utils";

const cat = (id: string, name: string): Category => ({
  id,
  name,
  icon: "coffee",
  color: "cat-food",
  kind: "expense",
});
const categories = [cat("a", "Alpha"), cat("b", "Beta"), cat("c", "Gamma"), cat("d", "Delta")];

describe("orderByFrequency", () => {
  it("puts most-used first and keeps seed order for ties", () => {
    const out = orderByFrequency(categories, { c: 9, b: 3 });
    expect(out.map((c) => c.id)).toEqual(["c", "b", "a", "d"]);
  });
  it("does not mutate the input", () => {
    orderByFrequency(categories, { d: 5 });
    expect(categories.map((c) => c.id)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("CategoryPicker", () => {
  it("renders chips in frequency order and reports selection", async () => {
    const onSelect = jest.fn();
    await renderWithProviders(
      <CategoryPicker
        categories={categories}
        counts={{ d: 10, a: 2 }}
        selectedId="a"
        onSelect={onSelect}
      />,
    );
    const labels = screen.getAllByTestId(/^category-/).map((n) => n.props.testID);
    expect(labels).toEqual(["category-d", "category-a", "category-b", "category-c"]);
    expect(screen.getByTestId("category-a").props.accessibilityState.selected).toBe(true);
  });
});
