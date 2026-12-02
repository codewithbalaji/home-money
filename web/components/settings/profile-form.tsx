"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  changePasswordAction,
  signOutAllAction,
  updateProfileAction,
} from "@/app/(app)/settings/actions";
import { signOut } from "@/app/(auth)/actions";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Field, FormError, SectionCard } from "./form-bits";
import { firstGrapheme, MEMBER_COLORS } from "./mappers";
import { useAction } from "./use-action";

export function ProfileForm({
  initial,
  email,
}: {
  initial: { displayName: string; avatarEmoji: string; color: string };
  email: string;
}) {
  const t = useTranslations("webSettings");
  const [name, setName] = useState(initial.displayName);
  const [emoji, setEmoji] = useState(initial.avatarEmoji);
  const [color, setColor] = useState(initial.color);
  const { run, pending, fieldErrors, error } = useAction();

  return (
    <SectionCard title={t("profile.title")}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateProfileAction({ displayName: name, avatarEmoji: emoji, color }), {
            success: t("saved"),
          });
        }}
      >
        <FormError message={error} />
        <div className="flex items-center gap-3">
          <MemberAvatar name={name || "?"} emoji={emoji} size={40} />
          <span className="text-base font-medium">{name}</span>
        </div>
        <Field label={t("profile.displayName")} error={fieldErrors.displayName}>
          {(a) => (
            <Input
              id={a.id}
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              aria-invalid={a.invalid || undefined}
              aria-describedby={a.describedBy}
            />
          )}
        </Field>
        <Field label={t("profile.avatarEmoji")} hint={t("profile.avatarHint")}>
          {(a) => (
            <Input
              id={a.id}
              value={emoji}
              onChange={(e) => setEmoji(firstGrapheme(e.target.value))}
              aria-describedby={a.describedBy}
              className="w-24"
            />
          )}
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-small font-medium">{t("profile.color")}</legend>
          <div className="flex flex-wrap gap-2">
            {MEMBER_COLORS.map((c) => (
              <label key={c.token} className="cursor-pointer">
                <input
                  type="radio"
                  name="color"
                  value={c.token}
                  checked={color === c.token}
                  onChange={() => setColor(c.token)}
                  aria-label={t("profile.colorOption", { name: t(`colors.${c.token}`) })}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "block size-8 rounded-full border-2 border-transparent peer-checked:border-text peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
                    c.swatch,
                  )}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t("profile.email")} hint={t("profile.emailHint")}>
          {(a) => <Input id={a.id} value={email} readOnly aria-describedby={a.describedBy} />}
        </Field>
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("saving") : t("save")}
        </Button>
      </form>
    </SectionCard>
  );
}

export function PasswordForm() {
  const t = useTranslations("webSettings");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const { run, pending, fieldErrors, error } = useAction();
  return (
    <SectionCard title={t("profile.passwordTitle")}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => changePasswordAction({ password, confirm }), {
            success: t("profile.passwordChanged"),
            onOk: () => {
              setPassword("");
              setConfirm("");
            },
          });
        }}
      >
        <FormError message={error} />
        <Field
          label={t("profile.newPassword")}
          hint={t("profile.passwordHint")}
          error={fieldErrors.password}
        >
          {(a) => (
            <Input
              id={a.id}
              type="password"
              value={password}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={a.invalid || undefined}
              aria-describedby={a.describedBy}
            />
          )}
        </Field>
        <Field label={t("profile.confirmPassword")} error={fieldErrors.confirm}>
          {(a) => (
            <Input
              id={a.id}
              type="password"
              value={confirm}
              autoComplete="new-password"
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={a.invalid || undefined}
              aria-describedby={a.describedBy}
            />
          )}
        </Field>
        <Button type="submit" variant="outline" disabled={pending} className="self-start">
          {t("profile.changePassword")}
        </Button>
      </form>
    </SectionCard>
  );
}

export function SignOutCard() {
  const t = useTranslations("webSettings");
  return (
    <SectionCard title={t("profile.sessionTitle")}>
      <div className="flex flex-wrap items-start gap-3">
        <form action={signOut}>
          <Button type="submit" variant="outline">
            {t("profile.signOut")}
          </Button>
        </form>
        <form action={signOutAllAction} className="flex flex-col gap-1">
          <Button type="submit" variant="outline">
            {t("profile.signOutAll")}
          </Button>
          <p className="text-small text-muted-foreground">{t("profile.signOutAllHint")}</p>
        </form>
      </div>
    </SectionCard>
  );
}
