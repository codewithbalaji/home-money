// delete-account: permanently deletes the caller's login.
// 1. verifies the caller's JWT (verify_jwt is off in config.jsonc; we call auth.getUser ourselves
//    so it works with both legacy and asymmetric JWT signing keys),
// 2. refuses with 409 {error:"last_admin"} when they are the last active admin of a household that
//    still has other login members (promote someone else first),
// 3. deletes their push tokens, then the auth user with the service role. The FK action
//    `members.user_id ON DELETE SET NULL` keeps their member row as a managed member
//    ("data stays with the household").
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !anonKey || !serviceKey) return json({ error: "server_misconfigured" }, 500);

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "not_authenticated" }, 401);

  const caller = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: who, error: whoErr } = await caller.auth.getUser(token);
  if (whoErr || !who.user) return json({ error: "not_authenticated" }, 401);
  const userId = who.user.id;

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const blocker = await admin.rpc("account_deletion_blocker", { p_user_id: userId });
  if (blocker.error) return json({ error: "internal", detail: blocker.error.message }, 500);
  if (blocker.data) return json({ error: blocker.data }, 409);

  const members = await admin.from("members").select("id").eq("user_id", userId);
  if (members.error) return json({ error: "internal", detail: members.error.message }, 500);
  const memberIds = (members.data ?? []).map((m: { id: string }) => m.id);
  if (memberIds.length > 0) {
    const del = await admin.from("push_tokens").delete().in("member_id", memberIds);
    if (del.error) return json({ error: "internal", detail: del.error.message }, 500);
  }

  const { error: delErr } = await admin.auth.admin.deleteUser(userId);
  if (delErr) return json({ error: "internal", detail: delErr.message }, 500);
  return json({ ok: true });
});
