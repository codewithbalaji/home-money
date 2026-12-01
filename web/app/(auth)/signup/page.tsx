import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { signUp } from "@/app/(auth)/actions";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { Card } from "@/components/ui/card";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [t, app] = await Promise.all([getTranslations("webAuth"), getTranslations("app")]);
  const { error } = await searchParams;
  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-small font-medium text-primary">{app("name")}</p>
        <h1 className="text-page font-semibold">{t("signupTitle")}</h1>
        <p className="text-small text-muted-foreground">{t("signupSubtitle")}</p>
      </header>
      <Card>
        <AuthForm
          mode="signup"
          action={signUp}
          initialError={error === "callbackFailed" ? error : undefined}
        />
        <div
          className="flex items-center gap-3 text-small text-muted-foreground"
          aria-hidden="true"
        >
          <span className="h-px flex-1 bg-border" />
          {t("or")}
          <span className="h-px flex-1 bg-border" />
        </div>
        <GoogleButton />
      </Card>
      <p className="text-small text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          {t("loginLink")}
        </Link>
      </p>
    </>
  );
}
