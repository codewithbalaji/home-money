import type {
  HomeMoneyClient,
  Household,
  HouseholdSettingsRow,
  Member,
  MemberPreferencesRow,
} from "../supabase";
import { unwrapNullable } from "./errors";
import { fromDb } from "./money";

export type HouseholdSettings = Omit<
  HouseholdSettingsRow,
  "gold_rate_22k_minor_per_g" | "gold_rate_24k_minor_per_g" | "require_note_above_minor"
> & {
  gold_rate_22k_minor_per_g: bigint | null;
  gold_rate_24k_minor_per_g: bigint | null;
  require_note_above_minor: bigint | null;
};

export interface MyContext {
  household: Household;
  settings: HouseholdSettings;
  member: Member;
  /** null only for a member created before preferences existed (should not happen). */
  preferences: MemberPreferencesRow | null;
  /** ISO time the household deletion was requested (purged 7 days later), or null. */
  deletionRequestedAt: string | null;
}

export function mapSettings(s: HouseholdSettingsRow): HouseholdSettings {
  return {
    ...s,
    gold_rate_22k_minor_per_g: fromDb(s.gold_rate_22k_minor_per_g),
    gold_rate_24k_minor_per_g: fromDb(s.gold_rate_24k_minor_per_g),
    require_note_above_minor: fromDb(s.require_note_above_minor),
  };
}

/** One round trip at app start. Returns null when the signed-in user has no household yet. */
export async function getMyContext(client: HomeMoneyClient): Promise<MyContext | null> {
  const raw = unwrapNullable(await client.rpc("my_context"));
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const c = raw as unknown as {
    household: Household;
    settings: HouseholdSettingsRow;
    member: Member;
    preferences: MemberPreferencesRow | null;
    deletion_requested_at?: string | null;
  };
  return {
    household: c.household,
    settings: mapSettings(c.settings),
    member: c.member,
    preferences: c.preferences,
    deletionRequestedAt: c.deletion_requested_at ?? c.household.deletion_requested_at ?? null,
  };
}
