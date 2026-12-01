import type { ZodError } from "zod";

/** What every settings / onboarding Server Action returns. Messages are already translated. */
export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; error?: string; fieldErrors?: Record<string, string> };

/** First issue per top-level field; messages are i18n keys like `validation.name.required`. */
export function zodFieldKeys(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "_");
    if (!(field in out)) out[field] = issue.message;
  }
  return out;
}

/** `validation.name.required` -> `name.required`; anything else is returned unchanged. */
export function stripValidationPrefix(key: string): string {
  return key.startsWith("validation.") ? key.slice("validation.".length) : key;
}

const KNOWN_API_CODES = new Set([
  "not_authenticated",
  "already_in_household",
  "invalid_argument",
  "invalid_invite_code",
  "invite_expired",
  "invite_used",
  "not_admin",
  "not_in_household",
  "currency_locked",
  "forbidden",
  "constraint_violation",
  "invalid_reference",
  "conflict",
  "not_found",
  "unknown",
]);

/** Maps an ApiError code to a key under `webSettings.errors`. */
export function apiErrorKey(code: string | undefined): string {
  return code && KNOWN_API_CODES.has(code) ? code : "generic";
}
