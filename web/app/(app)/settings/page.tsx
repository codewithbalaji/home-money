import { getTranslations } from "next-intl/server";
import { PasswordForm, ProfileForm, SignOutCard } from "@/components/settings/profile-form";
import { requireContext } from "@/components/settings/server";
import { PageHeader } from "@/components/shell/page-header";
import { getSessionContext } from "@/lib/session";

export default async function ProfilePage() {
  const [ctx, session, t] = await Promise.all([
    requireContext(),
    getSessionContext(),
    getTranslations("webSettings"),
  ]);
  return (
    <>
      <PageHeader title={t("nav.profile")} />
      <ProfileForm
        initial={{
          displayName: ctx.member.display_name,
          avatarEmoji: ctx.member.avatar_emoji ?? "",
          color: ctx.member.color,
        }}
        email={session.user?.email ?? ""}
      />
      <PasswordForm />
      <SignOutCard />
    </>
  );
}
