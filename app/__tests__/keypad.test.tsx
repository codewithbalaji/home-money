import { fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Text } from "react-native";
import { AmountKeypad, applyKey } from "../components/amount-keypad";
import { renderWithProviders } from "./test-utils";

describe("applyKey", () => {
  it("appends digits and 00", () => {
    expect(applyKey("", "1")).toBe("1");
    expect(applyKey("1", "00")).toBe("100");
    expect(applyKey("15", "0")).toBe("150");
  });
  it("ignores leading zeros", () => {
    expect(applyKey("", "0")).toBe("");
    expect(applyKey("", "00")).toBe("");
    expect(applyKey("0", "5")).toBe("05"); // never produced by the keypad itself
    expect(applyKey("", "5")).toBe("5");
  });
  it("backspaces down to empty", () => {
    expect(applyKey("150", "back")).toBe("15");
    expect(applyKey("5", "back")).toBe("");
    expect(applyKey("", "back")).toBe("");
  });
  it("respects max length", () => {
    expect(applyKey("123456789", "1")).toBe("123456789");
    expect(applyKey("1234567", "00", 9)).toBe("123456700");
    expect(applyKey("12345678", "00", 9)).toBe("12345678");
    expect(applyKey("12", "3", 3)).toBe("123");
    expect(applyKey("123", "4", 3)).toBe("123");
  });
});

describe("applyKey with decimals", () => {
  it("types 149.50 digit by digit", () => {
    let v = "";
    for (const k of ["1", "4", "9", ".", "5", "0"] as const) v = applyKey(v, k, 9, 2);
    expect(v).toBe("149.50");
  });
  it("starts a fraction from zero, once, and caps it at the currency decimals", () => {
    expect(applyKey("", ".", 9, 2)).toBe("0.");
    expect(applyKey("5", ".", 9, 2)).toBe("5.");
    expect(applyKey("5.", ".", 9, 2)).toBe("5.");
    expect(applyKey("5.25", "1", 9, 2)).toBe("5.25");
    expect(applyKey("0.", "0", 9, 2)).toBe("0.0");
  });
  it("ignores . for whole-unit currencies", () => {
    expect(applyKey("5", ".", 9, 0)).toBe("5");
  });
  it("backspaces through the fraction and back to empty", () => {
    expect(applyKey("149.50", "back", 9, 2)).toBe("149.5");
    expect(applyKey("149.", "back", 9, 2)).toBe("149");
    expect(applyKey("0.", "back", 9, 2)).toBe("");
  });
});

function Harness({ max, decimals }: { max?: number; decimals?: number }) {
  const [v, setV] = useState("");
  return (
    <>
      <Text testID="value">{v}</Text>
      <AmountKeypad
        value={v}
        onChange={setV}
        haptics={false}
        {...(decimals ? { decimals } : {})}
        {...(max ? { maxLength: max } : {})}
      />
    </>
  );
}

describe("AmountKeypad", () => {
  it("returns the typed digit string", async () => {
    await renderWithProviders(<Harness />);
    for (const k of ["0", "1", "5", "00"]) await fireEvent.press(screen.getByLabelText(k));
    expect(screen.getByTestId("value").props.children).toBe("1500");
    await fireEvent.press(screen.getByLabelText("Delete last digit"));
    expect(screen.getByTestId("value").props.children).toBe("150");
  });

  it("shows a decimal key instead of 00 for currencies with decimals", async () => {
    await renderWithProviders(<Harness decimals={2} />);
    expect(screen.queryByLabelText("00")).toBeNull();
    for (const k of ["1", "4", "9"]) await fireEvent.press(screen.getByLabelText(k));
    await fireEvent.press(screen.getByLabelText("Decimal point"));
    for (const k of ["5", "0"]) await fireEvent.press(screen.getByLabelText(k));
    expect(screen.getByTestId("value").props.children).toBe("149.50");
  });

  it("stops at max length", async () => {
    await renderWithProviders(<Harness max={3} />);
    for (const k of ["1", "2", "3", "4"]) await fireEvent.press(screen.getByLabelText(k));
    expect(screen.getByTestId("value").props.children).toBe("123");
  });
});
