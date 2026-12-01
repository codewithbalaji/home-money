import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSessionContext } from "@/lib/session";

/** Placeholder: real onboarding (country, household name, wallets, join code) comes next. */
export default async function OnboardingPage() {
  const ctx = await getSessionContext();
  if (!ctx.user) redirect("/login");
  if (ctx.hasMember) redirect("/");
  const t = await getTranslations("webShell");
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center px-4 py-8"
    >
      <Card>
        <h1 className="text-page font-semibold">{t("onboardingTitle")}</h1>
        <p className="text-base text-text-muted">{t("onboardingBody")}</p>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            {t("signOut")}
          </Button>
        </form>
      </Card>
    </main>
  );
}
