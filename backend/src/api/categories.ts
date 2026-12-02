import type { CategoryKind, HomeMoneyClient } from "../supabase";
import { unwrap } from "./errors";

export interface CategoryRecord {
  id: string;
  kind: CategoryKind;
  name: string;
  groupKey: string;
  icon: string;
  sortOrder: number;
  isSystem: boolean;
  isArchived: boolean;
}

const CATEGORY_COLUMNS = "id, kind, name, group_key, icon, sort_order, is_system, is_archived";

interface RawCategory {
  id: string;
  kind: CategoryKind;
  name: string;
  group_key: string;
  icon: string;
  sort_order: number;
  is_system: boolean;
  is_archived: boolean;
}

function mapCategory(c: RawCategory): CategoryRecord {
  return {
    id: c.id,
    kind: c.kind,
    name: c.name,
    groupKey: c.group_key,
    icon: c.icon,
    sortOrder: c.sort_order,
    isSystem: c.is_system,
    isArchived: c.is_archived,
  };
}

export async function listCategories(
  client: HomeMoneyClient,
  opts: { kind?: CategoryKind; includeArchived?: boolean } = {},
): Promise<CategoryRecord[]> {
  let q = client.from("categories").select(CATEGORY_COLUMNS);
  if (opts.kind) q = q.eq("kind", opts.kind);
  if (!opts.includeArchived) q = q.eq("is_archived", false);
  return unwrap(await q.order("sort_order").order("name")).map(mapCategory);
}

/** Uses per category since `since` (YYYY-MM-DD; default: last 90 days) for "most frequent first". */
export async function categoryUsageCounts(
  client: HomeMoneyClient,
  opts?: string | { since?: string; memberId?: string },
): Promise<Map<string, number>> {
  const { since, memberId } =
    typeof opts === "string" ? { since: opts, memberId: undefined } : (opts ?? {});
  const rows = unwrap(
    await client.rpc("category_usage_counts", {
      ...(since ? { p_since: since } : {}),
      ...(memberId ? { p_member_id: memberId } : {}),
    }),
  );
  return new Map(rows.map((r) => [r.category_id, r.use_count]));
}

export interface CategoryInput {
  kind: CategoryKind;
  name: string;
  groupKey?: string;
  icon?: string;
  sortOrder?: number;
}

export async function createCategory(
  client: HomeMoneyClient,
  input: CategoryInput,
): Promise<CategoryRecord> {
  return mapCategory(
    unwrap(
      await client
        .from("categories")
        .insert({
          kind: input.kind,
          name: input.name,
          group_key: input.groupKey,
          icon: input.icon,
          sort_order: input.sortOrder,
        })
        .select(CATEGORY_COLUMNS)
        .single(),
    ),
  );
}

export interface CategoryPatch {
  name?: string;
  groupKey?: string;
  icon?: string;
  sortOrder?: number;
  isArchived?: boolean;
}

/** System categories can be hidden (`isArchived`) but never deleted. */
export async function updateCategory(
  client: HomeMoneyClient,
  id: string,
  patch: CategoryPatch,
): Promise<CategoryRecord> {
  return mapCategory(
    unwrap(
      await client
        .from("categories")
        .update({
          name: patch.name,
          group_key: patch.groupKey,
          icon: patch.icon,
          sort_order: patch.sortOrder,
          is_archived: patch.isArchived,
        })
        .eq("id", id)
        .select(CATEGORY_COLUMNS)
        .single(),
    ),
  );
}
