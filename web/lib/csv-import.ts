/** CSV import (Settings > Data). Pure: parse, map columns, validate with the shared zod schema. */
import { makeTransactionSchema } from "@home-money/backend/schemas";

export const MAX_IMPORT_ROWS = 2000;
export const PREVIEW_ROWS = 20;

/** RFC 4180 parser: quoted cells, doubled quotes, CRLF/LF, BOM. Blank lines are dropped. */
export function parseCsv(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    cell = "";
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") endRow();
    else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      endRow();
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) endRow();
  return rows;
}

export const IMPORT_FIELDS = [
  "date",
  "amount",
  "kind",
  "category",
  "wallet",
  "member",
  "note",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
/** Column index per field; null = not in the file. */
export type Mapping = Record<ImportField, number | null>;

const SYNONYMS: Record<ImportField, string[]> = {
  date: ["date", "occurredon", "transactiondate", "day"],
  amount: ["amount", "amt", "value", "sum"],
  kind: ["kind", "type"],
  category: ["category", "cat"],
  wallet: ["wallet", "account", "paidfrom"],
  member: ["member", "person", "who", "spender"],
  note: ["note", "notes", "description", "narration", "memo"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Guess columns from header names (also reads our own export). Each column is used once. */
export function guessMapping(header: string[]): Mapping {
  const out: Mapping = {
    date: null,
    amount: null,
    kind: null,
    category: null,
    wallet: null,
    member: null,
    note: null,
  };
  const used = new Set<number>();
  const names = header.map(norm);
  for (const f of IMPORT_FIELDS) {
    const idx = names.findIndex((n, i) => !used.has(i) && SYNONYMS[f].includes(n));
    if (idx >= 0) {
      out[f] = idx;
      used.add(idx);
    }
  }
  return out;
}

export interface ImportLookups {
  currency: string;
  wallets: { id: string; name: string }[];
  categories: { id: string; name: string; kind: "income" | "expense" }[];
  members: { id: string; name: string }[];
  defaultWalletId: string;
  defaultMemberId: string;
}

export interface RowIssue {
  field: ImportField | "row";
  /** Full message path: `validation.*` or `webData.import.issue.*`. */
  key: string;
}

export interface ImportRecord {
  kind: "income" | "expense";
  amountMinor: bigint;
  occurredOn: string;
  walletId: string;
  memberId: string;
  categoryId: string;
  note: string | null;
}

export interface ParsedRow {
  /** 1-based line in the file (header = line 1). */
  line: number;
  cells: string[];
  record: ImportRecord | null;
  issues: RowIssue[];
}

/** `2026-12-01`, `01/12/2026`, `1-12-26` (day first) -> ISO or null. */
export function normalizeDate(text: string): string | null {
  const t = text.trim();
  let y: number;
  let m: number;
  let d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (dmy) {
    [d, m, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
    if ((dmy[3] as string).length === 2) y += 2000;
  } else return null;
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "₹1,250.50", "-300", "(40)" -> "1250.50" / "300" / "40" (sign dropped: kind decides direction). */
export function cleanAmount(text: string): string {
  return text.replace(/[^\d.]/g, "");
}

function kindOf(text: string): "income" | "expense" | "transfer" | "unknown" {
  const k = text.trim().toLowerCase();
  if (["income", "in", "credit", "cr"].includes(k)) return "income";
  if (["expense", "out", "debit", "dr"].includes(k)) return "expense";
  if (k === "transfer") return "transfer";
  return "unknown";
}

const byName = <T extends { name: string }>(list: T[], value: string): T | undefined => {
  const v = value.trim().toLowerCase();
  return list.find((x) => x.name.trim().toLowerCase() === v);
};

const ISSUE = "webData.import.issue.";

/** Validates one data row. Names are matched case-insensitively; blank wallet/member use the defaults. */
export function buildRow(
  cells: string[],
  line: number,
  mapping: Mapping,
  lookups: ImportLookups,
): ParsedRow {
  const get = (f: ImportField) => {
    const i = mapping[f];
    return i === null ? "" : (cells[i] ?? "").trim();
  };
  const issues: RowIssue[] = [];
  const fail = (field: ImportField | "row", key: string) => issues.push({ field, key });

  const kindText = get("kind");
  let kind: "income" | "expense" = "expense";
  if (kindText) {
    const k = kindOf(kindText);
    if (k === "transfer") fail("kind", `${ISSUE}transfer`);
    else if (k === "unknown") fail("kind", `${ISSUE}kind`);
    else kind = k;
  }
  const dateText = get("date");
  const occurredOn = normalizeDate(dateText);
  if (!dateText) fail("date", "validation.date.required");
  else if (!occurredOn) fail("date", "validation.date.invalid");

  const wallet = get("wallet") ? byName(lookups.wallets, get("wallet")) : undefined;
  if (get("wallet") && !wallet) fail("wallet", `${ISSUE}wallet`);
  const member = get("member") ? byName(lookups.members, get("member")) : undefined;
  if (get("member") && !member) fail("member", `${ISSUE}member`);
  const category = get("category")
    ? byName(
        lookups.categories.filter((c) => c.kind === kind),
        get("category"),
      )
    : undefined;
  if (get("category") && !category) fail("category", `${ISSUE}category`);

  // The shared schema is the single source of truth for the remaining rules.
  const parsed = makeTransactionSchema(lookups.currency).safeParse({
    kind,
    amount: cleanAmount(get("amount")),
    occurredOn: occurredOn ?? "",
    walletId: wallet?.id ?? lookups.defaultWalletId,
    memberId: member?.id ?? lookups.defaultMemberId,
    categoryId: category?.id ?? null,
    note: get("note").slice(0, 200) || undefined,
  });
  if (!parsed.success) {
    const fieldOf: Record<string, ImportField> = {
      amount: "amount",
      occurredOn: "date",
      categoryId: "category",
      walletId: "wallet",
      memberId: "member",
      note: "note",
      kind: "kind",
    };
    const flagged = new Set(issues.map((i) => i.field));
    for (const i of parsed.error.issues) {
      const f = fieldOf[String(i.path[0])] ?? "row";
      if (flagged.has(f)) continue;
      flagged.add(f);
      fail(f, i.message);
    }
  }
  if (!parsed.success || issues.length > 0) return { line, cells, record: null, issues };
  const v = parsed.data;
  return {
    line,
    cells,
    issues,
    record: {
      kind,
      amountMinor: v.amount,
      occurredOn: v.occurredOn,
      walletId: v.walletId,
      memberId: v.memberId ?? lookups.defaultMemberId,
      categoryId: v.categoryId as string, // schema guarantees a category for income/expense
      note: v.note ? v.note : null,
    },
  };
}

/** Skips the header (row 0). Throws RangeError past MAX_IMPORT_ROWS data rows. */
export function buildRows(rows: string[][], mapping: Mapping, lookups: ImportLookups): ParsedRow[] {
  const data = rows.slice(1);
  if (data.length > MAX_IMPORT_ROWS) throw new RangeError("too_many_rows");
  return data.map((cells, i) => buildRow(cells, i + 2, mapping, lookups));
}

/** Identity used to avoid importing the same entry twice (date + amount + note). */
export function dedupeKey(r: {
  occurredOn: string;
  amountMinor: bigint | number;
  note: string | null;
}): string {
  return `${r.occurredOn}|${r.amountMinor}|${(r.note ?? "").trim().toLowerCase()}`;
}

/**
 * Drops rows that already exist. `existing` holds one key per stored entry; each cancels at most one
 * file row, so two genuine identical entries in the file still import when only one exists.
 */
export function splitDuplicates(
  records: ImportRecord[],
  existing: string[],
): { fresh: ImportRecord[]; duplicates: number } {
  const counts = new Map<string, number>();
  for (const k of existing) counts.set(k, (counts.get(k) ?? 0) + 1);
  const fresh: ImportRecord[] = [];
  let duplicates = 0;
  for (const r of records) {
    const k = dedupeKey(r);
    const n = counts.get(k) ?? 0;
    if (n > 0) {
      counts.set(k, n - 1);
      duplicates++;
    } else fresh.push(r);
  }
  return { fresh, duplicates };
}
