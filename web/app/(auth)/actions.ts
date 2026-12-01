"use server";

import { redirect } from "next/navigation";

import { type AuthFieldErrors, loginSchema, signupSchema, validateAuth } from "@/lib/auth/schemas";
import { getSessionContext } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export interface AuthState {
  /** i18n key under `webAuth.errors`. */
  error?: string;
  fieldErrors?: AuthFieldErrors;
  /** Set when the account needs email confirmation before it can sign in. */
  checkEmail?: string;
  email?: string;
}

function readCredentials(formData: FormData) {
  return {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const input = readCredentials(formData);
  const checked = validateAuth(loginSchema, input);
  if (!checked.ok) return { fieldErrors: checked.errors, email: input.email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(checked.data);
  if (error) {
    return {
      error: error.status && error.status >= 500 ? "generic" : "invalidCredentials",
      email: input.email,
    };
  }
  const ctx = await getSessionContext();
  redirect(ctx.home);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const input = readCredentials(formData);
  const checked = validateAuth(signupSchema, input);
  if (!checked.ok) return { fieldErrors: checked.errors, email: input.email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp(checked.data);
  if (error) {
    return {
      error: error.status && error.status >= 500 ? "generic" : "signupFailed",
      email: input.email,
    };
  }
  if (!data.session) return { checkEmail: checked.data.email, email: input.email };
  redirect("/onboarding");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
