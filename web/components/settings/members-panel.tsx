"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  addManagedMemberAction,
  createInviteAction,
  updateMemberAction,
} from "@/app/(app)/settings/actions";
import { MemberAvatar } from "@/components/member-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettings } from "@/lib/settings";
import { Field, FormError, NativeSelect, SectionCard } from "./form-bits";
import { notify } from "./notify";
import { useAction } from "./use-action";

export interface MemberView {
  id: string;
  displayName: string;
  role: "admin" | "member";
  avatarEmoji: string | null;
  isActive: boolean;
  hasLogin: boolean;
  isMe: boolean;
}
export interface InviteView {
  code: string;
  expiresOn: string;
}

function CopyButton({ code }: { code: string }) {
  const t = useTranslations("webSettings");
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setDone(true);
          notify("success", t("copied"));
        } catch {
          /* clipboard blocked: code stays visible */
        }
      }}
    >
      {done ? <Check /> : <Copy />} {t("copy")}
      <span className="sr-only"> {code}</span>
    </Button>
  );
}

export function MembersPanel({
  members,
  invites,
  isAdmin,
}: {
  members: MemberView[];
  invites: InviteView[];
  isAdmin: boolean;
}) {
  const t = useTranslations("webSettings");
  const { date } = useSettings();
  const act = useAction();
  const add = useAction();
  const inv = useAction();
  const [name, setName] = useState("");

  return (
    <>
      <SectionCard title={t("members.title")}>
        <FormError message={act.error} />
        <ul aria-label={t("members.listLabel")} className="flex flex-col divide-y divide-border">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <MemberAvatar name={m.displayName} emoji={m.avatarEmoji} size={32} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">
                  {m.displayName}
                  {m.isMe ? (
                    <span className="text-muted-foreground"> ({t("members.you")})</span>
                  ) : null}
                </span>
                <span className="flex flex-wrap gap-1.5 pt-0.5">
                  <Badge variant="neutral">
                    {m.role === "admin" ? t("members.admin") : t("members.member")}
                  </Badge>
                  {!m.hasLogin ? <Badge variant="neutral">{t("members.managed")}</Badge> : null}
                  {!m.isActive ? <Badge variant="neutral">{t("members.inactive")}</Badge> : null}
                </span>
              </div>
              {isAdmin && !m.isMe ? (
                <div className="flex items-center gap-2">
                  <div className="w-32">
                    <label className="sr-only" htmlFor={`role-${m.id}`}>
                      {t("members.role", { name: m.displayName })}
                    </label>
                    <NativeSelect
                      id={`role-${m.id}`}
                      value={m.role}
                      onChange={(v) =>
                        act.run(() => updateMemberAction(m.id, { role: v as "admin" | "member" }), {
                          success: t("members.roleChanged"),
                        })
                      }
                      options={[
                        { value: "member", label: t("members.member") },
                        { value: "admin", label: t("members.admin") },
                      ]}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      act.run(() => updateMemberAction(m.id, { isActive: !m.isActive }), {
                        success: m.isActive ? t("members.deactivated") : t("members.reactivated"),
                      })
                    }
                  >
                    {m.isActive ? t("members.deactivate") : t("members.reactivate")}
                    <span className="sr-only"> {m.displayName}</span>
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </SectionCard>

      {isAdmin ? (
        <>
          <SectionCard title={t("members.inviteTitle")} description={t("members.inviteHint")}>
            <FormError message={inv.error} />
            <Button
              type="button"
              disabled={inv.pending}
              className="self-start"
              onClick={() =>
                inv.run(() => createInviteAction(), { success: t("members.inviteCreated") })
              }
            >
              {t("members.createInvite")}
            </Button>
            <h3 className="text-small font-medium">{t("members.activeInvites")}</h3>
            {invites.length === 0 ? (
              <p className="text-small text-muted-foreground">{t("members.noInvites")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {invites.map((i) => (
                  <li key={i.code} className="flex flex-wrap items-center justify-between gap-3">
                    <code
                      data-testid="invite-code"
                      className="text-section font-semibold tracking-widest tabular-nums"
                    >
                      {i.code}
                    </code>
                    <span className="text-small text-muted-foreground">
                      {t("members.expires", { date: date(i.expiresOn) })}
                    </span>
                    <CopyButton code={i.code} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title={t("members.addManagedTitle")}
            description={t("members.addManagedHint")}
          >
            <form
              noValidate
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                add.run(() => addManagedMemberAction({ name }), {
                  success: t("members.managedAdded"),
                  onOk: () => setName(""),
                });
              }}
            >
              <FormError message={add.error} />
              <Field label={t("members.managedName")} error={add.fieldErrors.name}>
                {(a) => (
                  <Input
                    id={a.id}
                    value={name}
                    maxLength={40}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={a.invalid || undefined}
                    aria-describedby={a.describedBy}
                  />
                )}
              </Field>
              <Button type="submit" variant="outline" disabled={add.pending} className="self-start">
                {t("members.addManaged")}
              </Button>
            </form>
          </SectionCard>
        </>
      ) : null}
    </>
  );
}
