import { incomeBySource } from "@home-money/backend/api";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { StackedBarChartLazy } from "@/components/reports/report-charts-lazy";
import { ReportPage } from "@/components/reports/report-page";
import { TableCard } from "@/components/reports/table-card";
import { StatBlock } from "@/components/stat-block";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { monthLabel, monthStart, withQuery } from "@/lib/format";
import { loadPageContext } from "@/lib/page-context";
import { buildIncomeTable, incomeCsv } from "@/lib/reports-data";
import { getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function IncomeReportPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("webReports2");
  return (
    <ReportPage title={t("incomeTitle")} member>
      <Body searchParams={searchParams} />
    </ReportPage>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const [t, ctx] = await Promise.all([
    getTranslations("webReports2"),
    loadPageContext(searchParams),
  ]);
  const rows = await incomeBySource(await getSupabase(), {
    from: monthStart(ctx.range.end, -5),
    to: ctx.range.end,
    memberIds: ctx.memberId ? [ctx.memberId] : undefined,
  });
  const tbl = buildIncomeTable(rows);
  const decimals = currencyDecimals(ctx.currency);
  const csv = incomeCsv(
    tbl,
    { month: t("month"), total: t("total"), avg: t("average"), min: t("min"), max: t("max") },
    monthLabel,
    decimals,
  );
  const chart = {
    stacks: tbl.sources.map((s) => ({ key: s.id, name: s.name })),
    rows: tbl.months.map((m, i) => {
      const r: Record<string, number | string> = { label: monthLabel(m) };
      for (const s of tbl.sources) r[s.id] = Number(s.byMonth[i] ?? 0n);
      return r;
    }),
  };
  const empty = tbl.overall.total === 0n;

  return (
    <>
      <p className="text-small text-text-muted">{t("incomeRange")}</p>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatBlock
            label={t("sixMonthAvg")}
            value={<AmountText minor={tbl.overall.avg} kind="income" size="stat" compact />}
          />
          <StatBlock
            label={t("lowestMonth")}
            value={<AmountText minor={tbl.overall.min} size="stat" compact />}
          />
          <StatBlock
            label={t("highestMonth")}
            value={<AmountText minor={tbl.overall.max} size="stat" compact />}
          />
        </div>
      </Card>
      {empty ? (
        <Card>
          <EmptyState message={t("incomeNoData")} />
        </Card>
      ) : (
        <>
          <Card>
            <StackedBarChartLazy rows={chart.rows} stacks={chart.stacks} />
            <p className="sr-only">{t("chartHidden")}</p>
          </Card>
          <TableCard csv={csv} filename={`income-${ctx.range.end}.csv`}>
            <Table aria-label={t("tableLabel")}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("month")}</TableHead>
                  {tbl.sources.map((s) => (
                    <TableHead key={s.id} scope="col" className="text-right">
                      {s.name}
                    </TableHead>
                  ))}
                  <TableHead scope="col" className="text-right">
                    {t("total")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tbl.months.map((m, i) => (
                  <TableRow key={m} className="h-11">
                    <TableCell className="font-medium">
                      <Link
                        href={withQuery("/transactions", {
                          period: m,
                          member: ctx.memberId,
                          kind: "income",
                        })}
                        className="hover:underline"
                      >
                        {monthLabel(m)}
                      </Link>
                    </TableCell>
                    {tbl.sources.map((s) => (
                      <TableCell key={s.id} className="text-right">
                        <AmountText
                          minor={s.byMonth[i] ?? 0n}
                          kind="income"
                          className="justify-end"
                        />
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      <AmountText
                        minor={tbl.monthTotals[i] ?? 0n}
                        kind="income"
                        className="justify-end"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <tfoot>
                {(
                  [
                    ["average", "avg"],
                    ["min", "min"],
                    ["max", "max"],
                  ] as const
                ).map(([label, key]) => (
                  <TableRow key={key} className="h-11 border-t font-semibold">
                    <TableHead scope="row">{t(label)}</TableHead>
                    {tbl.sources.map((s) => (
                      <TableCell key={s.id} className="text-right">
                        <AmountText minor={s[key]} className="justify-end" />
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      <AmountText minor={tbl.overall[key]} className="justify-end" />
                    </TableCell>
                  </TableRow>
                ))}
              </tfoot>
            </Table>
          </TableCard>
        </>
      )}
    </>
  );
}
