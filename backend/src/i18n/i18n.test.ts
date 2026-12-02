import { describe, expect, it } from "vitest";
import { en, enParts } from "./index";

describe("i18n", () => {
  it("has no duplicate top-level keys across area files", () => {
    const seen = new Map<string, string>();
    for (const [part, messages] of Object.entries(enParts)) {
      for (const key of Object.keys(messages)) {
        expect(seen.get(key), `key "${key}" in ${part} also in ${seen.get(key)}`).toBeUndefined();
        seen.set(key, part);
      }
    }
    expect(Object.keys(en).length).toBe(seen.size);
  });

  it("uses ICU placeholders, not i18next {{var}}", () => {
    expect(JSON.stringify(en)).not.toMatch(/\{\{/);
  });
});
