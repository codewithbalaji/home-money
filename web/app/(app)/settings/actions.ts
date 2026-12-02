"use server";

import type { MemberPreferencesPatch } from "@home-money/backend/api";
import {
  addManagedMember,
  createCategory,
  createInvite,
  createWallet,
  listCategories,
  updateCategory,
  updateHousehold,
  updateHouseholdSettings,
  updateMember,
  updateMyPreferences,
  updateWallet,
} from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import type { ActionResult } from "@/components/settings/action-result";
import { reorder } from "@/components/settings/mappers";
import {
  categoryForm,
  type HouseholdFormInput,
  makeHouseholdForm,
  type PreferencesPatch,
  type ProfileForm,
  passwordForm,
  preferencesPatch,
  preferencesToRow,
  profileForm,
  walletForm,
} from "@/components/settings/schemas";
import {
  apiClient,
  failFromError,
  failFromZod,
  failWith,
  requireContext,
} from "@/components/settings/server";
import { createClient } from "@/lib/supabase/server";

const refresh = () => revalidatePath("/", "layout");

async function guard<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    return failFromError(e);
  }
}

// ---------------------------------------------------------------- profile
export async function updateProfileAction(input: ProfileForm): Promise<ActionResult> {
  const p = profileForm.safeParse(input);
  if (!p.success) return failFromZod(p.error);
  return guard(async () => {
    const ctx = await requireContext();
    const client = await apiClient();
    await updateMember(client, ctx.member.id, {
      displayName: p.data.displayName,
      avatarEmoji: p.data.avatarEmoji?.trim() ? p.data.avatarEmoji.trim() : null,
      color: p.data.color,
    });
    refresh();
    return { ok: true };
  });
}

export async function changePasswordAction(input: {
  password: string;
  confirm: string;
}): Promise<ActionResult> {
  const p = passwordForm.safeParse(input);
  if (!p.success) {
    const t = await getTranslations("webSettings.errors");
    const fieldErrors: Record<string, string> = {};
    for (const i of p.error.issues) {
      fieldErrors[String(i.path[0])] ??= t(i.message as "passwordShort");
    }
    return { ok: false, fieldErrors };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: p.data.password });
  if (error) return failWith("generic");
  return { ok: true };
}

export async function signOutAllAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login");
}

// ---------------------------------------------------------- preferences
export async function updatePreferencesAction(patch: PreferencesPatch): Promise<ActionResult> {
  const p = preferencesPatch.safeParse(patch);
  if (!p.success) return failFromZod(p.error);
  return guard(async () => {
    const ctx = await requireContext();
    await updateMyPreferences(
      await apiClient(),
      ctx.member.id,
      preferencesToRow(p.data) as MemberPreferencesPatch,
    );
    refresh();
    return { ok: true };
  });
}

// ------------------------------------------------------------ household
export async function updateHouseholdAction(input: HouseholdFormInput): Promise<ActionResult> {
  return guard(async () => {
    const ctx = await requireContext();
    if (ctx.member.role !== "admin") return failWith("not_admin");
    const h = ctx.household;
    const currency = input.currencyCode ?? h.currency_code;
    const p = makeHouseholdForm(currency).safeParse(input);
    if (!p.success) return failFromZod(p.error);
    const d = p.data;
    if (d.timezone) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: d.timezone });
      } catch {
        return {
          ok: false,
          fieldErrors: {
            timezone: (await getTranslations("webSettings.errors"))("invalidTimezone"),
          },
        };
      }
    }
    const client = await apiClient();
    await updateHousehold(client, h.id, {
      name: d.name,
      countryCode: d.countryCode,
      currencyCode:
        d.currencyCode && d.currencyCode !== h.currency_code ? d.currencyCode : undefined,
      timezone: d.timezone,
      locale: d.locale,
      fyStartMonth: d.fyStartMonth,
      weekStart: d.weekStart,
      cycleStartDay: d.cycleStartDay,
    });
    const s = ctx.settings;
    const ratesChanged =
      (d.goldRate22kPerG !== undefined &&
        (d.goldRate22kPerG ?? null) !== s.gold_rate_22k_minor_per_g) ||
      (d.goldRate24kPerG !== undefined &&
        (d.goldRate24kPerG ?? null) !== s.gold_rate_24k_minor_per_g);
    await updateHouseholdSettings(client, h.id, {
      goldUnit: d.goldUnit,
      goldRate22kMinorPerG: d.goldRate22kPerG,
      goldRate24kMinorPerG: d.goldRate24kPerG,
      goldRateUpdatedOn: ratesChanged ? todayIn(d.timezone ?? h.timezone) : undefined,
      personalSpendVisibility: d.personalSpendVisibility,
      requireNoteAboveMinor: d.requireNoteAboveMinor,
      defaultReminderTime: d.defaultReminderTime,
    });
    refresh();
    return { ok: true };
  });
}

// -------------------------------------------------------------- members
export async function createInviteAction(): Promise<ActionResult<{ code: string }>> {
  return guard(async () => {
    const code = await createInvite(await apiClient());
    revalidatePath("/settings/members");
    return { ok: true, data: { code } };
  });
}

export async function addManagedMemberAction(input: { name: string }): Promise<ActionResult> {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 40) {
    const t = await getTranslations("validation");
    return {
      ok: false,
      fieldErrors: { name: name ? t("name.tooLong") : t("name.required") },
    };
  }
  return guard(async () => {
    await addManagedMember(await apiClient(), name);
    refresh();
    return { ok: true };
  });
}

export async function updateMemberAction(
  memberId: string,
  patch: { role?: "admin" | "member"; isActive?: boolean },
): Promise<ActionResult> {
  return guard(async () => {
    const ctx = await requireContext();
    if (ctx.member.role !== "admin") return failWith("not_admin");
    await updateMember(await apiClient(), memberId, patch);
    refresh();
    return { ok: true };
  });
}

// -------------------------------------------------------------- wallets
export async function saveWalletAction(input: {
  id?: string;
  name: string;
  kind: string;
  openingBalance: string;
  shared?: boolean;
}): Promise<ActionResult> {
  return guard(async () => {
    const ctx = await requireContext();
    const p = walletForm(ctx.household.currency_code).safeParse(input);
    if (!p.success) return failFromZod(p.error);
    const client = await apiClient();
    if (input.id) {
      await updateWallet(client, input.id, {
        name: p.data.name,
        kind: p.data.kind,
        openingBalanceMinor: p.data.openingBalance,
      });
    } else {
      await createWallet(client, {
        name: p.data.name,
        kind: p.data.kind,
        memberId: input.shared && ctx.member.role === "admin" ? null : ctx.member.id,
        openingBalanceMinor: p.data.openingBalance,
      });
    }
    revalidatePath("/settings/wallets");
    return { ok: true };
  });
}

export async function setWalletArchivedAction(
  id: string,
  archived: boolean,
): Promise<ActionResult> {
  return guard(async () => {
    await updateWallet(await apiClient(), id, { isArchived: archived });
    revalidatePath("/settings/wallets");
    return { ok: true };
  });
}

// ----------------------------------------------------------- categories
export async function saveCategoryAction(input: {
  id?: string;
  kind: string;
  name: string;
  groupKey: string;
  icon: string;
}): Promise<ActionResult> {
  const p = categoryForm.safeParse(input);
  if (!p.success) return failFromZod(p.error);
  return guard(async () => {
    const client = await apiClient();
    if (input.id) {
      await updateCategory(client, input.id, {
        name: p.data.name,
        groupKey: p.data.groupKey,
        icon: p.data.icon,
      });
    } else {
      const existing = await listCategories(client, { kind: p.data.kind, includeArchived: true });
      const next = existing.reduce((m, c) => Math.max(m, c.sortOrder), 0) + 10;
      await createCategory(client, {
        kind: p.data.kind,
        name: p.data.name,
        groupKey: p.data.groupKey,
        icon: p.data.icon,
        sortOrder: next,
      });
    }
    revalidatePath("/settings/categories");
    return { ok: true };
  });
}

export async function setCategoryArchivedAction(
  id: string,
  archived: boolean,
): Promise<ActionResult> {
  return guard(async () => {
    await updateCategory(await apiClient(), id, { isArchived: archived });
    revalidatePath("/settings/categories");
    return { ok: true };
  });
}

export async function moveCategoryAction(
  kind: "expense" | "income",
  id: string,
  dir: "up" | "down",
): Promise<ActionResult> {
  return guard(async () => {
    const client = await apiClient();
    const rows = await listCategories(client, { kind, includeArchived: true });
    const changes = reorder(rows, id, dir);
    for (const c of changes) await updateCategory(client, c.id, { sortOrder: c.sortOrder });
    revalidatePath("/settings/categories");
    return { ok: true };
  });
}
