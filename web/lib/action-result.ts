import "server-only";

import { ApiError } from "@home-money/backend/api";
import type { ZodError } from "zod";

import { getAppContext, getSupabase } from "@/lib/session";

/** What a form-backed Server Action returns: data, or a stable error code / per-field i18n keys. */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; code: string; fields?: Record<string, string> };

/** A zod failure as `{ field: "validation.x.y" }` (first issue per top-level field). */
export function zodFields(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export class InvalidInput extends Error {
  constructor(readonly fields: Record<string, string>) {
    super("invalid_input");
  }
}

/** Runs `fn` for the signed-in household; ApiError codes and validation failures become results. */
export async function runAction<T>(
  fn: (ctx: {
    client: Awaited<ReturnType<typeof getSupabase>>;
    currency: string;
    timezone: string;
  }) => Promise<T>,
): Promise<ActionResult<T>> {
  const ctx = await getAppContext();
  if (!ctx.user || !ctx.my) return { ok: false, code: "not_authenticated" };
  try {
    const client = await getSupabase();
    const data = await fn({
      client,
      currency: ctx.my.household.currency_code,
      timezone: ctx.my.household.timezone,
    });
    return { ok: true, data };
  } catch (e) {
    if (e instanceof InvalidInput) return { ok: false, code: "invalid_input", fields: e.fields };
    if (e instanceof ApiError) return { ok: false, code: e.code };
    return { ok: false, code: "unknown" };
  }
}
