import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Suspense } from "react";

import { MemberFilter } from "@/components/shell/member-filter";
import { PageHeader } from "@/components/shell/page-header";
import { PeriodPicker } from "@/components/shell/period-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { getMembers } from "@/lib/page-context";

/**
 * Report frame: header (title + the filters the report uses), back link, and the data body inside
 * Suspense so the shell paints before the report's single RPC returns.
 */
export async function ReportPage({
  title,
  member,
  period = true,
  controls,
  children,
}: {
  title: string;
  member?: boolean;
  period?: boolean;
  controls?: ReactNode;
  children: ReactNode;
}) {
  const t = await getTranslations("webReports2");
  const members = member ? await getMembers() : [];
  return (
    <>
      <PageHeader
        title={title}
        memberFilter={
          member ? (
            <MemberFilter members={members.map((m) => ({ id: m.id, name: m.displayName }))} />
          ) : undefined
        }
        periodPicker={period ? <PeriodPicker /> : controls}
      />
      <div className="flex flex-col gap-4">
        <Link
          href="/reports"
          className="w-fit text-small text-primary underline-offset-4 hover:underline"
        >
          {t("back")}
        </Link>
        <Suspense
          fallback={
            <div role="status" aria-label={t("loading")} className="flex flex-col gap-4">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-60 w-full" />
            </div>
          }
        >
          {children}
        </Suspense>
      </div>
    </>
  );
}
