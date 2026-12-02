import { NextResponse } from "next/server";

import { getSessionContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/** OAuth (Google) and email-link return point: exchanges the code for a session. */
export async function GET(request: Request) {
  const { origin, searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const ctx = await getSessionContext();
      return NextResponse.redirect(`${origin}${ctx.home}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=callbackFailed`);
}
