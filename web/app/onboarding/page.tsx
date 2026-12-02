import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { signOut } from "@/app/(auth)/actions";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { Button } from "@/components/ui/button";
import { getSessionContext } from "@/lib/session";

export default async function OnboardingPage() {
  const ctx = await getSessionContext();
  if (!ctx.user) redirect("/login");
  if (ctx.hasMember) redirect("/");
  const t = await getTranslations("webOnboarding");
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center gap-6 px-4 py-8"
    >
      <h1 className="text-page font-semibold">{t("title")}</h1>
      <OnboardingFlow
        signOutSlot={
          <form action={signOut}>
            <Button type="submit" variant="ghost" className="w-full">
              {t("signOut")}
            </Button>
          </form>
        }
      />
    </main>
  );
}
