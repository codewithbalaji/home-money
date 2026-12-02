import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BlockSkeleton } from "@/components/overview/block";
import { Budgets } from "@/components/overview/budgets";
import { ByMember } from "@/components/overview/by-member";
import { DueSoon } from "@/components/overview/due-soon";
import { Loans } from "@/components/overview/loans";
import { Recent } from "@/components/overview/recent";
import { SixMonths } from "@/components/overview/six-months";
import { Summary, SummarySkeleton } from "@/components/overview/summary";
import { Unlogged } from "@/components/overview/unlogged";
import { WhereItWent } from "@/components/overview/where-it-went";
import { AddButton } from "@/components/shell/add-button";
import { MemberFilter } from "@/components/shell/member-filter";
import { PageHeader } from "@/components/shell/page-header";
import { PeriodPicker } from "@/components/shell/period-picker";
import { getMembers, loadPageContext } from "@/lib/page-context";

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [nav, ctx, members] = await Promise.all([
    getTranslations("webNav"),
    loadPageContext(searchParams),
    getMembers(),
  ]);
  // Key by filter so Suspense fallbacks show again when the period or member changes.
  const key = `${ctx.range.start}:${ctx.memberId ?? ""}`;
  return (
    <>
      <PageHeader
        title={nav("overview")}
        memberFilter={
          <MemberFilter members={members.map((m) => ({ id: m.id, name: m.displayName }))} />
        }
        periodPicker={<PeriodPicker />}
        add={<AddButton />}
      />
      <div className="flex flex-col gap-4">
        <Suspense key={`s${key}`} fallback={<SummarySkeleton />}>
          <Summary ctx={ctx} />
        </Suspense>
        <div className="grid gap-4 lg:grid-cols-2">
          <Suspense key={`d${key}`} fallback={<BlockSkeleton rows={3} />}>
            <DueSoon />
          </Suspense>
          <Suspense key={`l${key}`} fallback={<BlockSkeleton rows={3} />}>
            <Loans />
          </Suspense>
          <Suspense key={`u${key}`} fallback={<BlockSkeleton rows={2} />}>
            <Unlogged ctx={ctx} />
          </Suspense>
          <Suspense key={`b${key}`} fallback={<BlockSkeleton rows={2} />}>
            <Budgets ctx={ctx} />
          </Suspense>
          <Suspense key={`w${key}`} fallback={<BlockSkeleton />}>
            <WhereItWent ctx={ctx} />
          </Suspense>
          <Suspense key={`m${key}`} fallback={<BlockSkeleton />}>
            <ByMember ctx={ctx} />
          </Suspense>
        </div>
        <Suspense key={`c${key}`} fallback={<BlockSkeleton rows={5} />}>
          <SixMonths ctx={ctx} />
        </Suspense>
        <Suspense key={`r${key}`} fallback={<BlockSkeleton rows={6} />}>
          <Recent ctx={ctx} />
        </Suspense>
      </div>
    </>
  );
}
