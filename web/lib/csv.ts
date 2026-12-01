/** CSV helpers (RFC 4180). Pure, no DOM, shared by the export route and the report buttons. */

/** Quote when needed; neutralise spreadsheet formulas in text cells (leading = + - @). */
export function csvCell(
  value: string | number | null | undefined,
  opts: { text?: boolean } = {},
): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (opts.text && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvLine(
  cells: Array<string | number | null | undefined>,
  textCols: number[] = [],
): string {
  return `${cells.map((c, i) => csvCell(c, { text: textCols.includes(i) })).join(",")}\r\n`;
}

export function toCsv(
  header: string[],
  rows: Array<Array<string | number | null | undefined>>,
  textCols: number[] = [],
): string {
  return csvLine(header) + rows.map((r) => csvLine(r, textCols)).join("");
}

/** Plain decimal for an amount in minor units (no symbol, no grouping): 15000 -> "150.00". */
export function plainAmount(minor: bigint | number, decimals = 2): string {
  const abs = typeof minor === "bigint" ? minor : BigInt(Math.trunc(minor));
  const neg = abs < 0n;
  const v = (neg ? -abs : abs).toString().padStart(decimals + 1, "0");
  if (decimals === 0) return `${neg ? "-" : ""}${v}`;
  return `${neg ? "-" : ""}${v.slice(0, -decimals)}.${v.slice(-decimals)}`;
}
