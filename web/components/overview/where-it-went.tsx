import { categoryBreakdown } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState } from "@/components/empty-state";
import { Bars } from "@/components/overview/bars";
import { Block, BlockError } from "@/components/overview/block";
import { categoryColor } from "@/lib/category-color";
import { withQuery } from "@/lib/format";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** Top spending categories, sorted bars -> categories report. One RPC. */
export async function WhereItWent({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webOverview");
  let rows: Awaited<ReturnType<typeof categoryBreakdown>>;
  try {
    rows = await categoryBreakdown(await getSupabase(), {
      from: ctx.range.start,
      to: ctx.range.end,
      memberIds: ctx.memberId ? [ctx.memberId] : undefined,
    });
  } catch {
    return <BlockError title={t("whereItWent")} />;
  }
  const top = rows
    .filter((r) => r.kind === "expense")
    .sort((a, b) => (a.amountMinor === b.amountMinor ? 0 : a.amountMinor > b.amountMinor ? -1 : 1))
    .slice(0, 6);
  return (
    <Block
      title={t("whereItWent")}
      link={{
        href: withQuery("/reports/categories", { period: ctx.range.start, member: ctx.memberId }),
        label: t("viewReport"),
      }}
    >
      {top.length === 0 ? (
        <EmptyState message={t("noSpending")} />
      ) : (
        <Bars
          label={t("whereItWent")}
          rows={top.map((r) => ({
            key: r.categoryId,
            weight: Number(r.amountMinor),
            label: (
              <>
                <CategoryIcon name={r.icon} color={categoryColor(r.groupKey)} />
                <span className="truncate">{r.name}</span>
              </>
            ),
            value: <AmountText minor={r.amountMinor} kind="expense" size="md" />,
          }))}
        />
      )}
    </Block>
  );
}
