const BIGINT_TAG = "__bigint";

/** JSON cannot carry `bigint` (money is bigint minor units), so tag it on the way out and revive it. */
export function serializeCache(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    typeof v === "bigint" ? { [BIGINT_TAG]: String(v) } : v,
  );
}
export function deserializeCache(text: string): unknown {
  return JSON.parse(text, (_k, v) =>
    v && typeof v === "object" && typeof v[BIGINT_TAG] === "string" ? BigInt(v[BIGINT_TAG]) : v,
  );
}
