import type { TFunction } from "i18next";

/** zod issues (messages are i18n keys) -> first translated message per top-level field. */
export function fieldErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
  t: TFunction,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "form");
    if (!(key in out)) out[key] = t(i.message);
  }
  return out;
}

/** i18n key for a save/payment failure (api errors carry a `code`). */
export function planErrorKey(e: unknown): string {
  const code =
    e && typeof e === "object" && "code" in e ? String((e as { code: unknown }).code) : "";
  switch (code) {
    case "invalid_split":
    case "split_sum_mismatch":
      return "mobilePlan.errors.split";
    case "principal_exceeds_outstanding":
      return "mobilePlan.errors.exceeds";
    case "debt_closed":
    case "bill_inactive":
      return "mobilePlan.errors.closed";
    default:
      return "mobilePlan.errors.save";
  }
}
