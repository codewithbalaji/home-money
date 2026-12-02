import type { GoalStatus, HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";
import { fromDb, toDb } from "./money";

export interface GoalRecord {
  id: string;
  name: string;
  targetMinor: bigint;
  targetOn: string | null;
  /** Goal = close this debt; progress then comes from the debt. */
  debtId: string | null;
  savedMinor: bigint;
  status: GoalStatus;
}

const GOAL_COLUMNS = "id, name, target_minor, target_on, debt_id, saved_minor, status";

interface RawGoal {
  id: string;
  name: string;
  target_minor: number;
  target_on: string | null;
  debt_id: string | null;
  saved_minor: number;
  status: GoalStatus;
}

function mapGoal(g: RawGoal): GoalRecord {
  return {
    id: g.id,
    name: g.name,
    targetMinor: fromDb(g.target_minor),
    targetOn: g.target_on,
    debtId: g.debt_id,
    savedMinor: fromDb(g.saved_minor),
    status: g.status,
  };
}

export async function listGoals(
  client: HomeMoneyClient,
  opts: { status?: GoalStatus } = {},
): Promise<GoalRecord[]> {
  let q = client.from("goals").select(GOAL_COLUMNS);
  if (opts.status) q = q.eq("status", opts.status);
  return unwrap(await q.order("name")).map(mapGoal);
}

export interface GoalInput {
  name: string;
  targetMinor: bigint;
  targetOn?: string | null;
  debtId?: string | null;
  savedMinor?: bigint;
  status?: GoalStatus;
}

export async function createGoal(client: HomeMoneyClient, input: GoalInput): Promise<GoalRecord> {
  return mapGoal(
    unwrap(
      await client
        .from("goals")
        .insert({
          name: input.name,
          target_minor: toDb(input.targetMinor),
          target_on: input.targetOn ?? null,
          debt_id: input.debtId ?? null,
          saved_minor: toDb(input.savedMinor),
          status: input.status,
        })
        .select(GOAL_COLUMNS)
        .single(),
    ),
  );
}

export async function updateGoal(
  client: HomeMoneyClient,
  id: string,
  patch: Partial<GoalInput>,
): Promise<GoalRecord> {
  return mapGoal(
    unwrap(
      await client
        .from("goals")
        .update({
          name: patch.name,
          target_minor: toDb(patch.targetMinor),
          target_on: patch.targetOn,
          debt_id: patch.debtId,
          saved_minor: toDb(patch.savedMinor),
          status: patch.status,
        })
        .eq("id", id)
        .select(GOAL_COLUMNS)
        .single(),
    ),
  );
}

export async function deleteGoal(client: HomeMoneyClient, id: string): Promise<void> {
  unwrap(await client.from("goals").delete().eq("id", id).select("id").single());
}

export interface GoalProgress {
  goalId: string;
  name: string;
  status: GoalStatus;
  targetMinor: bigint;
  /** Debt-linked goals: principal paid so far; otherwise the manually saved amount. */
  savedMinor: bigint;
  remainingMinor: bigint;
  /** 0-100, one decimal. */
  pct: number;
  targetOn: string | null;
  daysLeft: number | null;
  /** remaining / months left until targetOn (null without a future target date). */
  monthlyNeededMinor: bigint | null;
  debtId: string | null;
  isReached: boolean;
}

/** Active goals first (soonest target first). */
export async function goalProgress(client: HomeMoneyClient): Promise<GoalProgress[]> {
  return unwrap(await client.rpc("goal_progress")).map((r) => ({
    goalId: r.goal_id,
    name: r.name,
    status: r.status,
    targetMinor: fromDb(r.target_minor),
    savedMinor: fromDb(r.saved_minor),
    remainingMinor: fromDb(r.remaining_minor),
    pct: Number(r.pct),
    targetOn: r.target_on ?? null,
    daysLeft: r.days_left ?? null,
    monthlyNeededMinor: r.monthly_needed_minor === null ? null : fromDb(r.monthly_needed_minor),
    debtId: r.debt_id ?? null,
    isReached: r.is_reached,
  }));
}
