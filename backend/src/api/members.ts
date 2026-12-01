import type { HomeMoneyClient, MemberRole } from "../supabase";
import { unwrap } from "./errors";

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
