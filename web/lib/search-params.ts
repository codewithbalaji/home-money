import { createLoader, parseAsString } from "nuqs/server";

/** URL state shared by every page that has a header filter. Use with `useQueryStates` or the loader. */
export const filterParsers = {
  /** Start date (YYYY-MM-DD) of the selected cycle; absent = current cycle. */
  period: parseAsString,
  /** Member id; absent = everyone. */
  member: parseAsString,
};

/** Server Components: `const { period, member } = await loadFilters(searchParams)`. */
export const loadFilters = createLoader(filterParsers);
