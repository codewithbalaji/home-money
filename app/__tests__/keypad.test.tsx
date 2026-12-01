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

function Harness({ max }: { max?: number }) {
  const [v, setV] = useState("");
  return (
    <>
      <Text testID="value">{v}</Text>
      <AmountKeypad
        value={v}
        onChange={setV}
        haptics={false}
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

  it("stops at max length", async () => {
    await renderWithProviders(<Harness max={3} />);
    for (const k of ["1", "2", "3", "4"]) await fireEvent.press(screen.getByLabelText(k));
    expect(screen.getByTestId("value").props.children).toBe("123");
  });
});
