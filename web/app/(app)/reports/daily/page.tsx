import { dailySpend } from "@home-money/backend/api";
import { addDays } from "@home-money/backend/dates";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { DateText } from "@/components/reports/date-text";
import { Heatmap } from "@/components/reports/heatmap";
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
import { withQuery } from "@/lib/format";
import { loadPageContext } from "@/lib/page-context";
import { prefsFromContext } from "@/lib/prefs";
import { buildHeatGrid, dailyCsv, maxBig, weekdayAverages } from "@/lib/reports-data";
import { getAppContext, getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const WEEK_START = { sunday: 0, monday: 1, saturday: 6 } as const;
const DAYS = 84;

const weekdayName = (w: number) =>
  new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2024, 0, 7 + w)),
  );

export default async function DailyReportPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("webReports2");
  return (
    <ReportPage title={t("dailyTitle")} member>
      <Body searchParams={searchParams} />
    </ReportPage>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const [t, ctx, app] = await Promise.all([
    getTranslations("webReports2"),
    loadPageContext(searchParams),
    getAppContext(),
  ]);
  const weekStart = WEEK_START[prefsFromContext(app.my).week_start] ?? 1;
  const to = [ctx.range.end, ctx.today].sort()[0] ?? ctx.today;
  const from = addDays(to, -(DAYS - 1));
  const days = await dailySpend(await getSupabase(), {
    from,
    to,
    memberIds: ctx.memberId ? [ctx.memberId] : undefined,
  });
  const decimals = currencyDecimals(ctx.currency);
  const total = days.reduce((s, d) => s + d.totalMinor, 0n);
  const grid = buildHeatGrid(days, from, to, weekStart);
  const busiest = days.reduce<(typeof days)[number] | null>(
    (b, d) => (!b || d.totalMinor > b.totalMinor ? d : b),
    null,
  );
  const wd = weekdayAverages(days, from, to);
  const ordered = Array.from({ length: 7 }, (_, i) => wd[(i + weekStart) % 7]).filter(
    (x): x is (typeof wd)[number] => x !== undefined,
  );
  const maxAvg = maxBig(ordered.map((x) => x.avgMinor));
  const worst = ordered.find((x) => x.avgMinor === maxAvg);
  const newest = [...days].sort((a, b) => b.day.localeCompare(a.day));
  const csv = dailyCsv(
    newest,
    { date: t("date"), total: t("total"), entries: t("entries"), top: t("topCategory") },
    decimals,
  );

  return (
    <>
      <p className="text-small text-text-muted">{t("dailyRange")}</p>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatBlock
            label={t("dailyTotal")}
            value={<AmountText minor={total} kind="expense" size="stat" compact />}
          />
          <StatBlock
            label={t("dailyAvg")}
            value={<AmountText minor={total / BigInt(DAYS)} size="stat" compact />}
          />
          <StatBlock
            label={t("dailyBusiest")}
            value={
              busiest ? (
                <AmountText minor={busiest.totalMinor} size="stat" compact />
              ) : (
                <span className="text-stat font-semibold">-</span>
              )
            }
          />
        </div>
      </Card>
      {days.length === 0 ? (
        <Card>
          <EmptyState message={t("dailyNoData")} />
        </Card>
      ) : (
        <>
          <Card>
            <Heatmap
              cols={grid.cols}
              cells={grid.cells.map((c) => ({ ...c, totalMinor: c.totalMinor.toString() }))}
            />
          </Card>
          <Card>
            <h2 className="text-section font-semibold">{t("weekdayTitle")}</h2>
            {worst ? (
              <p className="text-small text-text-muted">
                {t("weekdayHint", { day: weekdayName(worst.weekday) })}
              </p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {ordered.map((w) => (
                <li key={w.weekday} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3">
                  <span className="text-small">{weekdayName(w.weekday)}</span>
                  <div className="h-3 overflow-hidden rounded-sm bg-muted" aria-hidden="true">
                    <div
                      className="h-full rounded-sm bg-primary"
                      style={{
                        width: `${maxAvg > 0n ? Math.round((Number(w.avgMinor) / Number(maxAvg)) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <AmountText minor={w.avgMinor} size="sm" />
                </li>
              ))}
            </ul>
          </Card>
          <TableCard
            title={t("daysTable")}
            csv={csv}
            filename={`daily-spending-${from}_${to}.csv`}
            textCols={[3]}
          >
            <Table aria-label={t("tableLabel")}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("date")}</TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("total")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("entries")}
                  </TableHead>
                  <TableHead scope="col">{t("topCategory")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {newest.map((d) => (
                  <TableRow key={d.day} className="h-11">
                    <TableCell className="font-medium">
                      <Link
                        href={withQuery("/transactions", {
                          period: d.day,
                          member: ctx.memberId,
                          kind: "expense",
                        })}
                        className="hover:underline"
                      >
                        <DateText iso={d.day} />
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      <AmountText minor={d.totalMinor} className="justify-end" />
                    </TableCell>
                    <TableCell className="text-right">{d.txnCount}</TableCell>
                    <TableCell>{d.topCategoryName ?? "-"}</TableCell>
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
