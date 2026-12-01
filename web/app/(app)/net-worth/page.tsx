import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AssetsSection } from "@/components/net-worth/assets-section";
import { NetWorthSummary } from "@/components/net-worth/summary";
import { BlockSkeleton } from "@/components/overview/block";
import { PageHeader } from "@/components/shell/page-header";
import { loadPageContext } from "@/lib/page-context";

export default async function NetWorthPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [nav, ctx] = await Promise.all([getTranslations("webNav"), loadPageContext(searchParams)]);
  return (
    <>
      <PageHeader title={nav("netWorth")} />
      <div className="flex flex-col gap-6">
        <Suspense fallback={<BlockSkeleton rows={5} />}>
          <NetWorthSummary ctx={ctx} />
        </Suspense>
        <Suspense fallback={<BlockSkeleton rows={4} />}>
          <AssetsSection ctx={ctx} />
        </Suspense>
      </div>
    </>
  );
}
