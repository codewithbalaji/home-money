import { cashflowSeries } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { InOutChartLazy } from "@/components/charts/charts-lazy";
import { EmptyState } from "@/components/empty-state";
import { Block, BlockError } from "@/components/overview/block";
import { monthLabel, monthStart, withQuery } from "@/lib/format";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** In vs out for the last 6 months -> cash-flow report. One RPC; chart is client-only. */
export async function SixMonths({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webOverview");
  const tc = await getTranslations("webCharts");
  let months: Awaited<ReturnType<typeof cashflowSeries>>;
  try {
    months = await cashflowSeries(await getSupabase(), {
      from: monthStart(ctx.range.end, -5),
      to: ctx.range.end,
      memberIds: ctx.memberId ? [ctx.memberId] : undefined,
    });
  } catch {
    return <BlockError title={t("lastSixMonths")} />;
  }
  const hasData = months.some((m) => m.incomeMinor > 0n || m.expenseMinor > 0n);
  const data = months.map((m) => ({
    label: monthLabel(m.month),
    income: Number(m.incomeMinor),
    expense: Number(m.expenseMinor),
  }));
  return (
    <Block
      title={t("lastSixMonths")}
      link={{
        href: withQuery("/reports/cash-flow", { period: ctx.range.start, member: ctx.memberId }),
        label: t("viewReport"),
      }}
    >
      {hasData ? (
        <>
          <InOutChartLazy data={data} />
          <table className="sr-only">
            <caption>{t("chartAlt")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("chartMonth")}</th>
                <th scope="col">{tc("in")}</th>
                <th scope="col">{tc("out")}</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <th scope="row">{monthLabel(m.month)}</th>
                  <td>
                    <AmountText minor={m.incomeMinor} />
                  </td>
                  <td>
                    <AmountText minor={m.expenseMinor} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <EmptyState message={t("noCashflow")} />
      )}
    </Block>
  );
}
