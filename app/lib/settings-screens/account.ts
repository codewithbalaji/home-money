import { deleteMyAccount, getAccountDeletionBlocker } from "@home-money/backend/api";
import { getSupabase } from "../supabase";
import { api } from "./client";

export async function changePassword(password: string): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ password });
  if (error) throw error;
}

/** Ends the session on every device (this one included; the route guard then shows sign-in). */
export async function signOutEverywhere(): Promise<void> {
  const { error } = await getSupabase().auth.signOut({ scope: "global" });
  if (error) throw error;
}

/** "last_admin" when the account cannot be deleted until someone else is made admin. */
export const accountDeletionBlocker = () => getAccountDeletionBlocker(api());

/** Deletes my login (the member row stays as a managed member). Caller then signs out locally. */
export const deleteAccount = () => deleteMyAccount(api());

/** Typed confirmation for account deletion. */
export const DELETE_WORD = "DELETE";
export const isDeleteConfirmed = (text: string) => text.trim() === DELETE_WORD;

/** Days a requested household deletion waits before it is purged. */
export const HOUSEHOLD_DELETE_DAYS = 7;

/** ISO date (YYYY-MM-DD) the household will be purged, from the request time. */
export function deletionDate(requestedAt: string): string {
  const d = new Date(requestedAt);
  d.setUTCDate(d.getUTCDate() + HOUSEHOLD_DELETE_DAYS);
  return d.toISOString().slice(0, 10);
}
