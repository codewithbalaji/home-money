import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { getSupabase } from "../supabase";

WebBrowser.maybeCompleteAuthSession();

export type OAuthResult = "ok" | "cancelled";

/** Pull the PKCE `code` out of a redirect URL (query or fragment). */
export function readAuthCode(url: string): string | null {
  const match = /[?&#]code=([^&#]+)/.exec(url);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

/**
 * Google sign-in via Supabase PKCE: open the provider page in the system browser, come back on the
 * `homemoney://` scheme and exchange the code for a session. Needs `homemoney://**` in the Supabase
 * redirect allow-list and a Google OAuth client configured in Supabase.
 */
export async function signInWithGoogle(): Promise<OAuthResult> {
  const supabase = getSupabase();
  const redirectTo = AuthSession.makeRedirectUri({ scheme: "homemoney", path: "sign-in" });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return "cancelled";
  const code = readAuthCode(result.url);
  if (!code) return "cancelled";
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
  return "ok";
}
