import { createLoader, parseAsString, parseAsStringLiteral } from "nuqs/server";

/** URL state shared by every page that has a header filter. Use with `useQueryStates` or the loader. */
export const filterParsers = {
  /** Start date (YYYY-MM-DD) of the selected cycle; absent = current cycle. */
  period: parseAsString,
  /** Member id; absent = everyone. */
  member: parseAsString,
};

/** Server Components: `const { period, member } = await loadFilters(searchParams)`. */
export const loadFilters = createLoader(filterParsers);

/** Extra URL state for /transactions (all optional; absent = no filter). */
export const txnParsers = {
  category: parseAsString,
  wallet: parseAsString,
  kind: parseAsStringLiteral(["income", "expense", "transfer"] as const),
  q: parseAsString,
};

export const loadTxnFilters = createLoader({ ...filterParsers, ...txnParsers });
