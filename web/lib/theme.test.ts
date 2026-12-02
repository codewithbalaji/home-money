// @vitest-environment node
import { readFileSync } from "node:fs";
import { categoryColors, colors } from "@home-money/backend/design";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function block(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block missing`).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf("\n}", start));
  const vars = new Map<string, string>();
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    const [, name, value] = m;
    if (name && value) vars.set(name, value.trim());
  }
  return vars;
}

describe("theme CSS matches design tokens", () => {
  for (const [scheme, selector] of [
    ["light", ":root"],
    ["dark", ".dark"],
  ] as const) {
    it(`${scheme} colours`, () => {
      const vars = block(selector);
      for (const [token, hex] of Object.entries(colors[scheme])) {
        expect(vars.get(token), `--${token} (${scheme})`).toBe(hex.toLowerCase());
      }
    });
  }

  it("category palette", () => {
    const vars = block(":root");
    for (const [token, hex] of Object.entries(categoryColors)) {
      expect(vars.get(token), `--${token}`).toBe(hex.toLowerCase());
    }
  });

  it("shadcn variables alias tokens", () => {
    const vars = block(":root");
    expect(vars.get("background")).toBe("var(--bg)");
    expect(vars.get("card")).toBe("var(--surface)");
    expect(vars.get("primary-foreground")).toBe("var(--on-primary)");
    expect(vars.get("destructive")).toBe("var(--danger)");
    expect(vars.get("ring")).toBe("var(--primary)");
  });

  it("uses 6/10 radii", () => {
    expect(css).toContain("--radius-md: 6px;");
    expect(css).toContain("--radius-xl: 10px;");
  });
});
