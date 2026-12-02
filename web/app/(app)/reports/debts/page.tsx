import { debtOutstandingSeries, debtProgress } from "@home-money/backend/api";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { DateText } from "@/components/reports/date-text";
import { DebtLineChartLazy } from "@/components/reports/report-charts-lazy";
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
import { monthLabel, monthStart } from "@/lib/format";
import { loadPageContext } from "@/lib/page-context";
import { debtsCsv, outstandingRows } from "@/lib/reports-data";
import { getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function DebtsReportPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("webReports2");
  return (
    <ReportPage title={t("debtsTitle")} period={false}>
      <Body searchParams={searchParams} />
    </ReportPage>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const [t, ctx] = await Promise.all([
    getTranslations("webReports2"),
    loadPageContext(searchParams),
  ]);
  const client = await getSupabase();
  const [debts, series] = await Promise.all([
    debtProgress(client),
    debtOutstandingSeries(client, { from: monthStart(ctx.today, -11), to: ctx.today }),
  ]);
  const decimals = currencyDecimals(ctx.currency);
  const open = debts.filter((d) => d.status !== "closed");
  const outstanding = open.reduce((s, d) => s + d.outstandingMinor, 0n);
  const interestFy = debts.reduce((s, d) => s + d.interestPaidFyMinor, 0n);
  const csv = debtsCsv(
    debts,
    {
      debt: t("debt"),
      outstanding: t("outstanding"),
      rate: t("rate"),
      emi: t("emi"),
      paid: t("paidPct"),
      payoff: t("payoff"),
    },
    decimals,
  );
  const chart = outstandingRows(series);
  const chartRows = chart.rows.map((r) => ({ ...r, label: monthLabel(String(r.month)) }));

  return (
    <>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatBlock
            label={t("totalOutstanding")}
            value={<AmountText minor={outstanding} kind="expense" size="stat" compact />}
          />
          <StatBlock
            label={t("interestFy")}
            value={<AmountText minor={interestFy} size="stat" compact />}
          />
          <StatBlock
            label={t("debtsCount")}
            value={<span className="text-stat font-semibold tabular-nums">{open.length}</span>}
          />
        </div>
      </Card>
      {debts.length === 0 ? (
        <Card>
          <EmptyState message={t("debtsNoData")} />
        </Card>
      ) : (
        <>
          {chartRows.length > 0 ? (
            <Card>
              <h2 className="text-section font-semibold">{t("debtChartTitle")}</h2>
              <DebtLineChartLazy rows={chartRows} series={chart.series} />
              <p className="sr-only">{t("chartHidden")}</p>
            </Card>
          ) : null}
          <TableCard csv={csv} filename={`debts-${ctx.today}.csv`}>
            <Table aria-label={t("tableLabel")}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("debt")}</TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("outstanding")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("rate")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("emi")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("paidPct")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("payoff")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {debts.map((d) => (
                  <TableRow key={d.debtId} className="h-11">
                    <TableCell className="font-medium">
                      <Link href={`/loans/${d.debtId}`} className="hover:underline">
                        {d.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      <AmountText minor={d.outstandingMinor} className="justify-end" />
                    </TableCell>
                    <TableCell className="text-right">
                      {d.interestRateBps === null
                        ? "-"
                        : t("ratePct", { rate: (d.interestRateBps / 100).toFixed(2) })}
                    </TableCell>
                    <TableCell className="text-right">
                      {d.emiMinor === null ? (
                        "-"
                      ) : (
                        <AmountText minor={d.emiMinor} className="justify-end" />
                      )}
                    </TableCell>
                    <TableCell className="text-right">{d.paidPct.toFixed(1)}%</TableCell>
                    <TableCell className="text-right">
                      {d.estPayoffOn ? <DateText iso={d.estPayoffOn} /> : t("noPayoff")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
        </>
      )}
    </>
  );
}
