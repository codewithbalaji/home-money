"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + error text. Errors are i18n keys from the zod schemas ("validation.x.y"). */
export function Field({
  id,
  label,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const tv = useTranslations("validation");
  const text = error
    ? tv(
        (error.startsWith("validation.") ? error.slice(11) : "id.invalid") as Parameters<
          typeof tv
        >[0],
      )
    : null;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !text ? <p className="text-small text-text-muted">{hint}</p> : null}
      {text ? (
        <p id={`${id}-error`} role="alert" className="text-small text-danger">
          {text}
        </p>
      ) : null}
    </div>
  );
}

/** Maps a failed Server Action result to a human sentence (webBills.errors.*). */
export function useActionError() {
  const t = useTranslations("webBills.errors");
  return (code: string) => {
    const key = code as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : t("generic");
  };
}
