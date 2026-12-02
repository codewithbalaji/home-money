import "server-only";

import { ApiError, getMyContext, type MyContext } from "@home-money/backend/api";
import type { HomeMoneyClient } from "@home-money/backend/supabase";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import type { ZodError } from "zod";

import { createClient } from "@/lib/supabase/server";
import {
  type ActionResult,
  apiErrorKey,
  stripValidationPrefix,
  zodFieldKeys,
} from "./action-result";

/** Typed API client for the signed-in user. */
export async function apiClient(): Promise<HomeMoneyClient> {
  return createClient();
}

export const loadContext = cache(
  async (): Promise<MyContext | null> => getMyContext(await apiClient()),
);

/** For settings pages: signed in and a member, else bounce. */
export async function requireContext(): Promise<MyContext> {
  const ctx = await loadContext();
  if (!ctx) redirect("/onboarding");
  return ctx;
}

export async function failFromError(e: unknown): Promise<Extract<ActionResult, { ok: false }>> {
  const t = await getTranslations("webSettings.errors");
  if (e instanceof ApiError) {
    if (e.code === "last_admin" || e.code === "name_mismatch" || e.code === "not_admin") {
      const p4 = await getTranslations("webP4.errors");
      return { ok: false, error: p4(e.code) };
    }
    return { ok: false, error: t(apiErrorKey(e.code) as "generic") };
  }
  // Next's redirect() throws; never swallow it.
  if (e && typeof e === "object" && "digest" in e) throw e;
  return { ok: false, error: t("generic") };
}

export async function failFromZod(error: ZodError): Promise<Extract<ActionResult, { ok: false }>> {
  const t = await getTranslations("validation");
  const fieldErrors: Record<string, string> = {};
  for (const [field, key] of Object.entries(zodFieldKeys(error))) {
    fieldErrors[field] = t(stripValidationPrefix(key) as "name.required");
  }
  return { ok: false, fieldErrors };
}

export async function failWith(key: string): Promise<Extract<ActionResult, { ok: false }>> {
  const t = await getTranslations("webSettings.errors");
  return { ok: false, error: t(key as "generic") };
}
