import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Card with a title and one text link on the right (web/DESIGN.md Overview). */
export function Block({
  title,
  link,
  children,
  className,
}: {
  title: string;
  link?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-section font-semibold">{title}</h2>
        {link ? (
          <Link
            href={link.href}
            className="rounded-sm text-small text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {link.label}
          </Link>
        ) : null}
      </div>
      {children}
    </Card>
  );
}

export function BlockSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <Card className={className} aria-hidden="true">
      <Skeleton className="h-6 w-40" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </Card>
  );
}

/** Inline message when one block fails; the rest of the page still renders. */
export async function BlockError({ title }: { title: string }) {
  const t = await getTranslations("webOverview");
  return (
    <Block title={title}>
      <p role="alert" className="text-small text-text-muted">
        {t("blockError")}
      </p>
    </Block>
  );
}
