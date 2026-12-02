import type { HomeMoneyClient, MemberRole, UpdateRow } from "../supabase";
import { ApiError, toApiError, unwrap, unwrapNullable } from "./errors";

export interface MemberRecord {
  id: string;
  displayName: string;
  role: MemberRole;
  color: string;
  avatarEmoji: string | null;
  isActive: boolean;
  /** false = managed member (no login). */
  hasLogin: boolean;
}

export async function listMembers(client: HomeMoneyClient): Promise<MemberRecord[]> {
  const rows = unwrap(
    await client
      .from("members")
      .select("id, display_name, role, color, avatar_emoji, is_active, user_id")
      .order("display_name"),
  );
  return rows.map((m) => ({
    id: m.id,
    displayName: m.display_name,
    role: m.role,
    color: m.color,
    avatarEmoji: m.avatar_emoji,
    isActive: m.is_active,
    hasLogin: m.user_id !== null,
  }));
}

/** Admin only. Returns the new member id. */
export async function addManagedMember(
  client: HomeMoneyClient,
  displayName: string,
): Promise<string> {
  return unwrap(await client.rpc("add_managed_member", { p_display_name: displayName }));
}

/** Admin only. Returns a 6-character code valid for 7 days. */
export async function createInvite(client: HomeMoneyClient): Promise<string> {
  return unwrap(await client.rpc("create_invite"));
}

export interface CreateHouseholdInput {
  name: string;
  countryCode: string;
  currencyCode: string;
  timezone: string;
  locale: string;
  fyStartMonth: number;
  weekStart: number; // 0 = Sunday ... 6 = Saturday
  displayName: string;
}

/** Creates the household and makes the caller its admin. Returns the household id. */
export async function createHousehold(
  client: HomeMoneyClient,
  input: CreateHouseholdInput,
): Promise<string> {
  return unwrap(
    await client.rpc("create_household", {
      p_name: input.name,
      p_country_code: input.countryCode,
      p_currency_code: input.currencyCode,
      p_timezone: input.timezone,
      p_locale: input.locale,
      p_fy_start_month: input.fyStartMonth,
      p_week_start: input.weekStart,
      p_display_name: input.displayName,
    }),
  );
}

/** Joins with an invite code. Returns the household id. */
export async function joinHousehold(
  client: HomeMoneyClient,
  code: string,
  displayName: string,
): Promise<string> {
  return unwrap(await client.rpc("join_household", { p_code: code, p_display_name: displayName }));
}

export interface MemberPatch {
  displayName?: string;
  avatarEmoji?: string | null;
  color?: string;
  /** Admin only. Demoting/deactivating the last active admin fails with `last_admin`. */
  role?: MemberRole;
  /** Admin only. */
  isActive?: boolean;
}

/**
 * Update a member. Admins may edit anyone; a member may edit their own display fields. Role /
 * active changes by a non-admin fail with `not_admin`; the last active admin cannot be demoted or
 * deactivated (`last_admin`).
 */
export async function updateMember(
  client: HomeMoneyClient,
  memberId: string,
  patch: MemberPatch,
): Promise<MemberRecord> {
  const update: UpdateRow<"members"> = {};
  if (patch.displayName !== undefined) update.display_name = patch.displayName;
  if (patch.avatarEmoji !== undefined) update.avatar_emoji = patch.avatarEmoji;
  if (patch.color !== undefined) update.color = patch.color;
  if (patch.role !== undefined) update.role = patch.role;
  if (patch.isActive !== undefined) update.is_active = patch.isActive;
  const m = unwrap(
    await client
      .from("members")
      .update(update)
      .eq("id", memberId)
      .select("id, display_name, role, color, avatar_emoji, is_active, user_id")
      .single(),
  ) as {
    id: string;
    display_name: string;
    role: MemberRole;
    color: string;
    avatar_emoji: string | null;
    is_active: boolean;
    user_id: string | null;
  };
  return {
    id: m.id,
    displayName: m.display_name,
    role: m.role,
    color: m.color,
    avatarEmoji: m.avatar_emoji,
    isActive: m.is_active,
    hasLogin: m.user_id !== null,
  };
}

/** Admin only. Starts the 7-day deletion grace period; the typed name must match exactly. Returns the request time (ISO). */
export async function requestHouseholdDeletion(
  client: HomeMoneyClient,
  confirmName: string,
): Promise<string> {
  return unwrap(await client.rpc("request_household_deletion", { p_confirm_name: confirmName }));
}

/** Admin only. Cancels a pending household deletion. */
export async function cancelHouseholdDeletion(client: HomeMoneyClient): Promise<void> {
  const { error } = await client.rpc("cancel_household_deletion");
  if (error) throw toApiError(error);
}

/** 'last_admin' when the caller is the last admin of a household with other login members, else null. */
export async function getAccountDeletionBlocker(
  client: HomeMoneyClient,
): Promise<"last_admin" | null> {
  const v = unwrapNullable(await client.rpc("my_account_deletion_blocker"));
  return v === "last_admin" ? "last_admin" : null;
}

/**
 * Permanently deletes the signed-in user's login (Edge Function `delete-account`). Their member row
 * stays in the household as a managed member. Throws ApiError `last_admin` when they must promote
 * another admin first. Sign out locally afterwards.
 */
export async function deleteMyAccount(client: HomeMoneyClient): Promise<void> {
  const { error } = await client.functions.invoke("delete-account", { method: "POST" });
  if (!error) return;
  let code = "";
  const ctx = (error as { context?: unknown }).context;
  if (ctx && typeof (ctx as { json?: unknown }).json === "function") {
    try {
      code = String(
        ((await (ctx as { json: () => Promise<unknown> }).json()) as { error?: unknown }).error ??
          "",
      );
    } catch {
      /* non-JSON error body */
    }
  }
  if (code === "last_admin") throw new ApiError("last_admin", code, error);
  if (code === "not_authenticated") throw new ApiError("not_authenticated", code, error);
  throw new ApiError("unknown", error.message, error);
}
