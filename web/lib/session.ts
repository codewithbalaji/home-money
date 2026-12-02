import "server-only";

import { getMyContext, type MyContext } from "@home-money/backend/api";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

export interface SessionContext {
  user: { id: string; email: string | null } | null;
  /** True when the user has a `members` row, i.e. finished onboarding. */
  hasMember: boolean;
  /** Where a signed-in user should land. */
  home: "/" | "/onboarding";
}

export interface AppContext extends SessionContext {
  /** Household, settings, member and preferences; null until onboarding is done. */
  my: MyContext | null;
}

/** One Supabase client per request (cookies are read once). */
export const getSupabase = cache(createClient);

/**
 * Who is signed in, and their household context. One `my_context()` round trip, cached per request.
 * Claims are validated locally (no auth-server call).
 */
export const getAppContext = cache(async (): Promise<AppContext> => {
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { user: null, hasMember: false, home: "/onboarding", my: null };
  const user = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
  let my: MyContext | null = null;
  try {
    my = await getMyContext(supabase);
  } catch {
    my = null;
  }
  const hasMember = my !== null;
  return { user, hasMember, home: hasMember ? "/" : "/onboarding", my };
});

/** Who is signed in and have they finished onboarding? */
export const getSessionContext = getAppContext;
