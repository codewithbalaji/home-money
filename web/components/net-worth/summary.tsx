import { netWorthSeries } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { NetWorthChartLazy } from "@/components/net-worth/chart-lazy";
import { Bars } from "@/components/overview/bars";
import { SectionCard } from "@/components/settings/form-bits";
import { Card } from "@/components/ui/card";
import { monthLabel, monthStart } from "@/lib/format";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

const KINDS = ["property", "gold", "savings", "investment", "vehicle", "other"] as const;

/** Net worth = assets - debts, by kind, and the last 12 months. One RPC. */
export async function NetWorthSummary({ ctx }: { ctx: PageContext }): Promise<ReactElement> {
  const t = await getTranslations("webNetWorth");
  const tc = await getTranslations("webCharts");
  let series: Awaited<ReturnType<typeof netWorthSeries>>;
  try {
    series = await netWorthSeries(await getSupabase(), {
      from: monthStart(ctx.today, -11),
      to: ctx.today,
    });
  } catch {
    return (
      <SectionCard title={t("title")}>
        <p role="alert" className="text-small text-text-muted">
          {t("loadFailed")}
        </p>
      </SectionCard>
    );
  }
  const now = series[series.length - 1];
  if (!now || (now.assetsMinor === 0n && now.debtsMinor === 0n)) {
    return (
      <Card>
        <EmptyState message={t("empty")} />
      </Card>
    );
  }
  const byKind = KINDS.map((k) => ({
    kind: k,
    minor: now[`${k}Minor` as const],
  })).filter((r) => r.minor > 0n);
  const neg = now.netMinor < 0n;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-small text-text-muted">{t("net")}</p>
          <AmountText
            minor={neg ? -now.netMinor : now.netMinor}
            kind={neg ? "expense" : undefined}
            size="stat"
          />
        </Card>
        <Card>
          <p className="text-small text-text-muted">{t("assets")}</p>
          <AmountText minor={now.assetsMinor} size="stat" />
        </Card>
        <Card>
          <p className="text-small text-text-muted">{t("debts")}</p>
          <AmountText minor={now.debtsMinor} size="stat" />
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title={t("byKind")} description={t("byKindNote")}>
          <Bars
            label={t("byKind")}
            rows={[
              ...byKind.map((r) => ({
                key: r.kind,
                weight: Number(r.minor),
                label: <span className="truncate">{t(`kinds.${r.kind}`)}</span>,
                value: <AmountText minor={r.minor} size="md" />,
              })),
              ...(now.debtsMinor > 0n
                ? [
                    {
                      key: "debts",
                      weight: Number(now.debtsMinor),
                      label: <span className="truncate">{t("lessDebts")}</span>,
                      value: <AmountText minor={now.debtsMinor} kind="expense" size="md" />,
                    },
                  ]
                : []),
            ]}
          />
        </SectionCard>
        <SectionCard title={t("trend")}>
          <NetWorthChartLazy
            name={tc("net")}
            data={series.map((p) => ({ label: monthLabel(p.month), net: Number(p.netMinor) }))}
          />
        </SectionCard>
      </div>
      <SectionCard title={t("tableTitle")}>
        <section
          className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-ring"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must be able to scroll the wide table
          tabIndex={0}
          aria-label={t("tableTitle")}
        >
          <table className="w-full text-base">
            <caption className="sr-only">{t("tableTitle")}</caption>
            <thead>
              <tr className="border-b border-border text-left text-small text-text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("month")}
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  {t("assets")}
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  {t("debts")}
                </th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">
                  {t("net")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[...series].reverse().map((p) => (
                <tr key={p.month}>
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    {monthLabel(p.month)}
                  </th>
                  <td className="px-3 py-2 text-right">
                    <AmountText minor={p.assetsMinor} size="md" />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <AmountText minor={p.debtsMinor} size="md" />
                  </td>
                  <td className="py-2 pl-3 text-right">
                    <AmountText
                      minor={p.netMinor < 0n ? -p.netMinor : p.netMinor}
                      kind={p.netMinor < 0n ? "expense" : undefined}
                      size="md"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </SectionCard>
    </>
  );
}
