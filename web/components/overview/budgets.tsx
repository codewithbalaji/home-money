import { budgetVsActual } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";

import { AmountText } from "@/components/amount-text";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState } from "@/components/empty-state";
import { Block, BlockError } from "@/components/overview/block";
import { nearLimit } from "@/components/overview/map";
import { categoryColor } from "@/lib/category-color";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** Categories at 80% of their budget or more -> /plan. One RPC. */
export async function Budgets({ ctx }: { ctx: PageContext }): Promise<ReactElement> {
  const t = await getTranslations("webOverview2");
  let rows: Awaited<ReturnType<typeof budgetVsActual>>;
  try {
    rows = await budgetVsActual(await getSupabase(), { from: ctx.range.start, to: ctx.range.end });
  } catch {
    return <BlockError title={t("budgetsTitle")} />;
  }
  const near = nearLimit(rows);
  return (
    <Block title={t("budgetsTitle")} link={{ href: "/plan", label: t("viewPlan") }}>
      {rows.length === 0 ? (
        <EmptyState message={t("budgetsNone")} />
      ) : near.length === 0 ? (
        <EmptyState message={t("budgetsOk")} />
      ) : (
        <ul aria-label={t("budgetsTitle")} className="flex flex-col gap-3">
          {near.map((b) => {
            const over = b.pctUsed >= 100;
            return (
              <li key={b.categoryId} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3 text-base">
                  <span className="flex min-w-0 items-center gap-2">
                    <CategoryIcon name={b.icon} color={categoryColor(b.groupKey)} />
                    <span className="truncate">{b.categoryName}</span>
                  </span>
                  <AmountText minor={b.actualMinor} size="md" />
                </div>
                <div aria-hidden="true" className="h-2 rounded-sm bg-muted">
                  <div
                    className={`h-2 rounded-sm ${over ? "bg-danger" : "bg-warning"}`}
                    style={{ width: `${Math.min(100, Math.round(b.pctUsed))}%` }}
                  />
                </div>
                <p className="text-small text-text-muted">
                  {over
                    ? t("overBy", { pct: Math.round(b.pctUsed) })
                    : t("usedPct", { pct: Math.round(b.pctUsed) })}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Block>
  );
}
