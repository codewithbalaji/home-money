import { memberCategoryMatrix } from "@home-money/backend/api";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { CompareToggle } from "@/components/reports/compare-toggle";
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
import { pctChange, withQuery } from "@/lib/format";
import { loadPageContext } from "@/lib/page-context";
import { buildMemberMatrix, membersCsv, stackedByMember } from "@/lib/reports-data";
import { getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function MembersReportPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("webReports2");
  return (
    <ReportPage title={t("membersTitle")}>
      <Body searchParams={searchParams} />
    </ReportPage>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const compare = sp.compare !== "0";
  const [t, ctx] = await Promise.all([
    getTranslations("webReports2"),
    loadPageContext(searchParams),
  ]);
  const client = await getSupabase();
  const [cur, prev] = await Promise.all([
    memberCategoryMatrix(client, { from: ctx.range.start, to: ctx.range.end }),
    compare
      ? memberCategoryMatrix(client, { from: ctx.prevRange.start, to: ctx.prevRange.end })
      : Promise.resolve([]),
  ]);
  const m = buildMemberMatrix(cur);
  const prevTotals = new Map(buildMemberMatrix(prev).members.map((x) => [x.id, x.total]));
  const prevGrand = buildMemberMatrix(prev).grand;
  const decimals = currencyDecimals(ctx.currency);
  const csv = membersCsv(m, { member: t("member"), total: t("total") }, decimals);
  const chart = stackedByMember(m, 6);
  const base = { period: ctx.range.start };
  const delta = compare ? pctChange(m.grand, prevGrand) : null;
  const [top] = m.members;

  return (
    <>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatBlock
            label={t("totalSpent")}
            value={<AmountText minor={m.grand} kind="expense" size="stat" compact />}
            delta={
              delta
                ? {
                    direction: delta.direction,
                    text:
                      delta.direction === "flat"
                        ? t("sameAsLast")
                        : t("vsLast", { percent: delta.percent }),
                  }
                : undefined
            }
          />
          <StatBlock
            label={t("biggestSpender")}
            value={<span className="text-stat font-semibold">{top?.name ?? "-"}</span>}
          />
          <StatBlock
            label={t("membersCount")}
            value={<span className="text-stat font-semibold tabular-nums">{m.members.length}</span>}
          />
        </div>
      </Card>
      {m.members.length === 0 ? (
        <Card>
          <EmptyState message={t("membersNoData")} />
        </Card>
      ) : (
        <>
          <Card>
            <StackedBarChartLazy
              rows={chart.rows}
              stacks={chart.stacks}
              otherLabel={chart.hasOther ? t("other") : undefined}
            />
            <p className="sr-only">{t("chartHidden")}</p>
          </Card>
          <TableCard
            csv={csv}
            filename={`members-${ctx.range.start}_${ctx.range.end}.csv`}
            extra={<CompareToggle />}
          >
            <Table aria-label={t("tableLabel")}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("member")}</TableHead>
                  {m.categories.map((c) => (
                    <TableHead key={c.id} scope="col" className="text-right">
                      {c.name}
                    </TableHead>
                  ))}
                  <TableHead scope="col" className="text-right">
                    {t("total")}
                  </TableHead>
                  {compare ? (
                    <TableHead scope="col" className="text-right">
                      {t("lastPeriod")}
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {m.members.map((row) => (
                  <TableRow key={row.id} className="h-11">
                    <TableCell className="font-medium">
                      <Link
                        href={withQuery("/transactions", {
                          ...base,
                          member: row.id,
                          kind: "expense",
                        })}
                        aria-label={t("viewTransactions", { name: row.name })}
                        className="hover:underline"
                      >
                        {row.name}
                      </Link>
                    </TableCell>
                    {m.categories.map((c) => {
                      const v = m.cells.get(`${row.id}:${c.id}`);
                      return (
                        <TableCell key={c.id} className="text-right">
                          {v === undefined ? (
                            "-"
                          ) : (
                            <Link
                              href={withQuery("/transactions", {
                                ...base,
                                member: row.id,
                                category: c.id,
                                kind: "expense",
                              })}
                              className="hover:underline"
                            >
                              <span className="sr-only">{`${row.name}, ${c.name}: `}</span>
                              <AmountText minor={v} className="justify-end" />
                            </Link>
                          )}
                        </TableCell>
                      );
                    })}
                    <TableCell className="text-right">
                      <AmountText minor={row.total} className="justify-end" />
                    </TableCell>
                    {compare ? (
                      <TableCell className="text-right">
                        {prevTotals.has(row.id) ? (
                          <AmountText
                            minor={prevTotals.get(row.id) ?? 0n}
                            className="justify-end"
                          />
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
              <tfoot>
                <TableRow className="h-11 border-t font-semibold">
                  <TableHead scope="row">{t("total")}</TableHead>
                  {m.categories.map((c) => (
                    <TableCell key={c.id} className="text-right">
                      <AmountText minor={c.total} className="justify-end" />
                    </TableCell>
                  ))}
                  <TableCell className="text-right">
                    <AmountText minor={m.grand} className="justify-end" />
                  </TableCell>
                  {compare ? (
                    <TableCell className="text-right">
                      <AmountText minor={prevGrand} className="justify-end" />
                    </TableCell>
                  ) : null}
                </TableRow>
              </tfoot>
            </Table>
          </TableCard>
        </>
      )}
    </>
  );
}
