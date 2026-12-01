import { listMembers } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { MembersPanel } from "@/components/settings/members-panel";
import { apiClient, requireContext } from "@/components/settings/server";
import { PageHeader } from "@/components/shell/page-header";

export default async function MembersPage() {
  const [ctx, t] = await Promise.all([requireContext(), getTranslations("webSettings")]);
  const isAdmin = ctx.member.role === "admin";
  const client = await apiClient();
  const [members, invites] = await Promise.all([
    listMembers(client),
    isAdmin
      ? client
          .from("invites")
          .select("code, expires_at")
          .is("used_by", null)
          .gt("expires_at", new Date().toISOString())
          .order("expires_at")
          .limit(20)
          .then((r) => r.data ?? [])
      : Promise.resolve([]),
  ]);
  return (
    <>
      <PageHeader title={t("nav.members")} />
      <MembersPanel
        isAdmin={isAdmin}
        members={members.map((m) => ({
          id: m.id,
          displayName: m.displayName,
          role: m.role,
          avatarEmoji: m.avatarEmoji,
          isActive: m.isActive,
          hasLogin: m.hasLogin,
          isMe: m.id === ctx.member.id,
        }))}
        invites={invites.map((i) => ({ code: i.code, expiresOn: i.expires_at.slice(0, 10) }))}
      />
    </>
  );
}
