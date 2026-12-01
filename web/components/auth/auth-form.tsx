"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId } from "react";

import type { AuthState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AuthFormProps {
  mode: "login" | "signup";
  action: (prev: AuthState, formData: FormData) => Promise<AuthState>;
  /** Error key from the URL (`?error=`), e.g. a failed OAuth callback. */
  initialError?: string;
}

export function AuthForm({ mode, action, initialError }: AuthFormProps) {
  const t = useTranslations("webAuth");
  const [state, formAction, pending] = useActionState(action, { error: initialError });
  const id = useId();
  const emailId = `${id}-email`;
  const passwordId = `${id}-password`;
  const emailErr = state.fieldErrors?.email;
  const passwordErr = state.fieldErrors?.password;
  const isSignup = mode === "signup";

  if (state.checkEmail) {
    return (
      <div role="status" className="flex flex-col gap-2">
        <h2 className="text-section font-semibold">{t("checkEmailTitle")}</h2>
        <p className="text-small text-muted-foreground">
          {t("checkEmailBody", { email: state.checkEmail })}
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.error ? (
        <p
          role="alert"
          className="rounded-md border border-danger px-3 py-2 text-small text-danger"
        >
          {t(`errors.${state.error}` as "errors.generic")}
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={emailId}>{t("email")}</Label>
        <Input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={state.email ?? ""}
          aria-invalid={emailErr ? true : undefined}
          aria-describedby={emailErr ? `${emailId}-error` : undefined}
        />
        {emailErr ? (
          <p id={`${emailId}-error`} className="text-small text-danger">
            {t(`errors.${emailErr}` as "errors.emailInvalid")}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={passwordId}>{t("password")}</Label>
        <Input
          id={passwordId}
          name="password"
          type="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          aria-invalid={passwordErr ? true : undefined}
          aria-describedby={
            [isSignup ? `${passwordId}-hint` : null, passwordErr ? `${passwordId}-error` : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
        />
        {isSignup ? (
          <p id={`${passwordId}-hint`} className="text-small text-muted-foreground">
            {t("passwordHint")}
          </p>
        ) : null}
        {passwordErr ? (
          <p id={`${passwordId}-error`} className="text-small text-danger">
            {t(`errors.${passwordErr}` as "errors.passwordShort")}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("submitting") : t(isSignup ? "submitSignup" : "submitLogin")}
      </Button>
    </form>
  );
}
