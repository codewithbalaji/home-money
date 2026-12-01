import { periodSummary } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { BlockError } from "@/components/overview/block";
import { StatBlock } from "@/components/stat-block";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { type Delta, pctChange } from "@/lib/format";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

export function SummarySkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Card key={i}>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-4 w-28" />
        </Card>
      ))}
    </div>
  );
}

/** Money in · Money out · Left, with change vs the previous period. Two RPCs in parallel. */
export async function Summary({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webOverview");
  const memberIds = ctx.memberId ? [ctx.memberId] : undefined;
  let cur: Awaited<ReturnType<typeof periodSummary>>;
  let prev: Awaited<ReturnType<typeof periodSummary>>;
  try {
    const client = await getSupabase();
    [cur, prev] = await Promise.all([
      periodSummary(client, { from: ctx.range.start, to: ctx.range.end, memberIds }),
      periodSummary(client, { from: ctx.prevRange.start, to: ctx.prevRange.end, memberIds }),
    ]);
  } catch {
    return <BlockError title={t("moneyIn")} />;
  }
  const text = (d: Delta | null) =>
    d === null
      ? { direction: "flat" as const, text: t("vsPreviousNew") }
      : d.direction === "flat"
        ? { direction: "flat" as const, text: t("sameAsPrevious") }
        : { direction: d.direction, text: t("vsPrevious", { percent: d.percent }) };
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card>
        <StatBlock
          label={t("moneyIn")}
          value={<AmountText minor={cur.incomeMinor} kind="income" size="stat" compact />}
          delta={text(pctChange(cur.incomeMinor, prev.incomeMinor))}
        />
      </Card>
      <Card>
        <StatBlock
          label={t("moneyOut")}
          value={<AmountText minor={cur.expenseMinor} kind="expense" size="stat" compact />}
          delta={text(pctChange(cur.expenseMinor, prev.expenseMinor))}
        />
      </Card>
      <Card>
        <StatBlock
          label={t("left")}
          value={
            <AmountText
              minor={cur.netMinor < 0n ? -cur.netMinor : cur.netMinor}
              kind={cur.netMinor < 0n ? "expense" : undefined}
              size="stat"
              compact
            />
          }
          delta={text(pctChange(cur.netMinor, prev.netMinor))}
        />
      </Card>
    </div>
  );
}
