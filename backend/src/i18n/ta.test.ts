import {
  isArgumentElement,
  isPluralElement,
  isPoundElement,
  isSelectElement,
  isTagElement,
  type MessageFormatElement,
  parse,
} from "@formatjs/icu-messageformat-parser";
import { describe, expect, it } from "vitest";
import { en, enParts, ta, taParts } from "./index";

/** Argument names (with their kind) plus plural/select option keys used by a message. */
function signature(ast: MessageFormatElement[], out: Set<string> = new Set()): Set<string> {
  for (const el of ast) {
    if (isPoundElement(el)) {
      out.add("#");
    } else if (isArgumentElement(el)) {
      out.add(`arg:${el.value}`);
    } else if (isPluralElement(el) || isSelectElement(el)) {
      out.add(`${isPluralElement(el) ? "plural" : "select"}:${el.value}`);
      for (const [key, option] of Object.entries(el.options)) {
        out.add(`${el.value}/${key}`);
        signature(option.value, out);
      }
    } else if (isTagElement(el)) {
      out.add(`tag:${el.value}`);
      signature(el.children, out);
    } else if ("value" in el && "style" in el) {
      out.add(`arg:${(el as { value: string }).value}`);
    }
  }
  return out;
}

/** Every argument name, ignoring which plural categories a language uses. */
function argNames(ast: MessageFormatElement[]): string[] {
  return [...signature(ast)]
    .filter((s) => s.startsWith("arg:") || s.startsWith("plural:") || s.startsWith("select:"))
    .map((s) => s.split(":")[1] as string)
    .sort();
}

describe("ta messages", () => {
  it("has the same area files as en", () => {
    expect(Object.keys(taParts).sort()).toEqual(Object.keys(enParts).sort());
  });

  it("has exactly the same keys as en (no missing, no extra)", () => {
    const enKeys = Object.keys(flatten(en)).sort();
    const taKeys = Object.keys(flatten(ta)).sort();
    expect(taKeys.filter((k) => !enKeys.includes(k))).toEqual([]);
    expect(enKeys.filter((k) => !taKeys.includes(k))).toEqual([]);
  });

  it("parses every message and keeps ICU argument names identical", () => {
    const enFlat = flatten(en);
    const taFlat = flatten(ta);
    for (const [key, enMsg] of Object.entries(enFlat)) {
      const taMsg = taFlat[key] as string;
      expect(taMsg.trim().length, `${key} is empty`).toBeGreaterThan(0);
      const taAst = parse(taMsg);
      expect(argNames(taAst), `${key} arguments differ`).toEqual(argNames(parse(enMsg)));
    }
  });

  it("uses only the plural/select options the English message defines", () => {
    const enFlat = flatten(en);
    const taFlat = flatten(ta);
    for (const [key, enMsg] of Object.entries(enFlat)) {
      const wanted = [...signature(parse(enMsg))].filter((s) => s.includes("/")).sort();
      const got = [...signature(parse(taFlat[key] as string))]
        .filter((s) => s.includes("/"))
        .sort();
      // Tamil may use `other` only where English splits one/other, never an unknown category.
      for (const g of got) expect(wanted, `${key}: option ${g}`).toContain(g);
    }
  });

  it("does not use i18next {{var}} syntax", () => {
    expect(JSON.stringify(ta)).not.toMatch(/\{\{/);
  });
});

function flatten(
  obj: unknown,
  prefix = "",
  out: Record<string, string> = {},
): Record<string, string> {
  if (typeof obj === "string") {
    out[prefix] = obj;
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}
