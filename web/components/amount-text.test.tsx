import { resolvePrefs } from "@home-money/backend/locale";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AmountText, AmountView } from "@/components/amount-text";
import { SettingsProvider } from "@/lib/settings";

const prefs = resolvePrefs();
const hidden = resolvePrefs({ hide_amounts: true });
const intl = resolvePrefs(null, { country: "US" });

function text(el: HTMLElement) {
  return el.textContent ?? "";
}

describe("AmountView", () => {
  it("expense: U+2212 minus, text colour", () => {
    const { container } = render(<AmountView minor={1_200_000n} kind="expense" prefs={prefs} />);
    const el = container.firstElementChild as HTMLElement;
    expect(text(el)).toBe("−₹12,000");
    expect(el.className).toContain("text-text");
    expect(el.className).not.toContain("text-income");
  });

  it("income: plus sign, income colour", () => {
    const { container } = render(<AmountView minor={3_000_000n} kind="income" prefs={prefs} />);
    const el = container.firstElementChild as HTMLElement;
    expect(text(el)).toBe("+₹30,000");
    expect(el.className).toContain("text-income");
  });

  it("transfer: no sign, muted, arrows icon", () => {
    const { container } = render(<AmountView minor={20_000n} kind="transfer" prefs={prefs} />);
    const el = container.firstElementChild as HTMLElement;
    expect(text(el)).toBe("₹200");
    expect(el.className).toContain("text-text-muted");
    expect(el.querySelector("svg")).not.toBeNull();
  });

  it("uses Indian grouping and compact form", () => {
    const full = render(<AmountView minor={12_500_000n} prefs={prefs} />);
    expect(text(full.container)).toBe("₹1,25,000");
    const short = render(<AmountView minor={12_500_000n} prefs={prefs} compact kind="expense" />);
    expect(text(short.container)).toBe("−₹1.25L");
  });

  it("follows the number system of the settings", () => {
    const { container } = render(<AmountView minor={12_500_000n} prefs={intl} />);
    expect(text(container)).toBe("$125,000");
  });

  it("hide amounts masks the value and keeps no sign or icon", () => {
    const { container } = render(<AmountView minor={500n} kind="transfer" prefs={hidden} />);
    expect(text(container)).toBe("₹ •••");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("accepts number minor units", () => {
    const { container } = render(<AmountView minor={14_950} prefs={prefs} />);
    expect(text(container)).toBe("₹149.50");
  });
});

describe("AmountText", () => {
  it("reads prefs from SettingsProvider", () => {
    render(
      <SettingsProvider prefs={hidden}>
        <AmountText minor={100n} kind="expense" />
      </SettingsProvider>,
    );
    expect(screen.getByText("₹ •••")).toBeInTheDocument();
  });

  it("throws outside a provider", () => {
    const spy = console.error;
    console.error = () => {};
    expect(() => render(<AmountText minor={1n} />)).toThrow(/SettingsProvider/);
    console.error = spy;
  });
});
