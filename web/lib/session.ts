import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

export interface SessionContext {
  user: { id: string; email: string | null } | null;
  /** True when the user has a `members` row, i.e. finished onboarding. */
  hasMember: boolean;
  /** Where a signed-in user should land. */
  home: "/" | "/onboarding";
}

/**
 * Who is signed in and have they finished onboarding?
 * TODO: replace the `members` query with the `my_context()` RPC (one round trip, includes prefs).
 */
export const getSessionContext = cache(async (): Promise<SessionContext> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { user: null, hasMember: false, home: "/onboarding" };

  const user = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
  // `members` may not exist yet (schema in progress): treat any error as "no member".
  const { data: rows, error } = await supabase
    .from("members" as never)
    .select("id")
    .eq("user_id", user.id)
    .limit(1);
  const hasMember = !error && Array.isArray(rows) && rows.length > 0;
  return { user, hasMember, home: hasMember ? "/" : "/onboarding" };
});
