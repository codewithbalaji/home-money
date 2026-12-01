import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BlockSkeleton } from "@/components/overview/block";
import { BudgetsSection } from "@/components/plan/budgets-section";
import { CalculatorsSection } from "@/components/plan/calculators-section";
import { GoalsSection } from "@/components/plan/goals-section";
import { PageHeader } from "@/components/shell/page-header";
import { PeriodPicker } from "@/components/shell/period-picker";
import { loadPageContext } from "@/lib/page-context";

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [nav, ctx] = await Promise.all([getTranslations("webNav"), loadPageContext(searchParams)]);
  return (
    <>
      <PageHeader title={nav("plan")} periodPicker={<PeriodPicker />} />
      <div className="flex flex-col gap-6">
        <Suspense key={`b${ctx.range.start}`} fallback={<BlockSkeleton rows={4} />}>
          <BudgetsSection ctx={ctx} />
        </Suspense>
        <Suspense fallback={<BlockSkeleton rows={4} />}>
          <GoalsSection />
        </Suspense>
        <Suspense fallback={<BlockSkeleton rows={4} />}>
          <CalculatorsSection ctx={ctx} />
        </Suspense>
      </div>
    </>
  );
}
