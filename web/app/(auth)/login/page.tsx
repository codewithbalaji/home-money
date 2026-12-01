import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { signIn } from "@/app/(auth)/actions";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { Card } from "@/components/ui/card";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const [t, app] = await Promise.all([getTranslations("webAuth"), getTranslations("app")]);
  const { error, notice } = await searchParams;
  const p4 = notice === "accountDeleted" ? await getTranslations("webP4.login") : null;
  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-small font-medium text-primary">{app("name")}</p>
        <h1 className="text-page font-semibold">{t("loginTitle")}</h1>
        <p className="text-small text-muted-foreground">{t("loginSubtitle")}</p>
      </header>
      {p4 ? (
        <p role="status" className="rounded-md border border-border px-3 py-2 text-small">
          {p4("accountDeleted")}
        </p>
      ) : null}
      <Card>
        <AuthForm
          mode="login"
          action={signIn}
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
        {t("noAccount")}{" "}
        <Link
          href="/signup"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("signupLink")}
        </Link>
      </p>
    </>
  );
}
