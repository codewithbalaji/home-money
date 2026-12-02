import { pivotYear } from "@home-money/backend/api";
import { addMonths, fyLabel, fyRange, type IsoDate, todayIn } from "@home-money/backend/dates";
import { currencyDecimals } from "@home-money/backend/money";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Fragment } from "react";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { ReportPage } from "@/components/reports/report-page";
import { TableCard } from "@/components/reports/table-card";
import { StatBlock } from "@/components/stat-block";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { monthLabel, withQuery } from "@/lib/format";
import { prefsFromContext } from "@/lib/prefs";
import { resolveFyStart, sumYearRows, yearCsv } from "@/lib/reports-data";
import { getAppContext, getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Signed money: a loss prints as spending (minus), never colour-only. */
function Net({ v, size }: { v: bigint; size?: "stat" }) {
  return (
    <AmountText
      minor={v < 0n ? -v : v}
      kind={v < 0n ? "expense" : undefined}
      size={size}
      compact
      className={size ? undefined : "justify-end"}
    />
  );
}

async function fyContext(searchParams: SearchParams) {
  const [sp, app] = await Promise.all([searchParams, getAppContext()]);
  const prefs = prefsFromContext(app.my);
  const today = todayIn(prefs.timezone);
  const raw = Array.isArray(sp.fy) ? sp.fy[0] : sp.fy;
  const fyStartOf = (d: IsoDate) => fyRange(d, prefs.fy_start_month).start;
  const start = resolveFyStart(raw, today, fyStartOf);
  return { prefs, today, start, fyStartOf };
}

export default async function YearReportPage({ searchParams }: { searchParams: SearchParams }) {
  const [t, fy] = await Promise.all([getTranslations("webReports2"), fyContext(searchParams)]);
  const label = fyLabel(fy.start, fy.prefs.fy_start_month);
  const prev = addMonths(fy.start, -12);
  const next = addMonths(fy.start, 12);
  const hasNext = next <= fy.today;
  const picker = (
    <fieldset aria-label={t("fyLabel")} className="m-0 flex items-center gap-1 border-0 p-0">
      <Link
        href={withQuery("/reports/year", { fy: prev })}
        aria-label={t("previousYear")}
        className={buttonVariants({ variant: "outline", size: "icon" })}
      >
        <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
      </Link>
      <span className="min-w-28 px-2 text-center text-small font-medium tabular-nums">{label}</span>
      {hasNext ? (
        <Link
          href={withQuery("/reports/year", { fy: next })}
          aria-label={t("nextYear")}
          className={buttonVariants({ variant: "outline", size: "icon" })}
        >
          <ChevronRight className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className={`${buttonVariants({ variant: "outline", size: "icon" })} pointer-events-none opacity-50`}
        >
          <ChevronRight className="size-5" strokeWidth={1.75} />
        </span>
      )}
    </fieldset>
  );
  return (
    <ReportPage title={t("yearTitle")} period={false} controls={picker}>
      <Body searchParams={searchParams} />
    </ReportPage>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const [t, fy] = await Promise.all([getTranslations("webReports2"), fyContext(searchParams)]);
  const rows = await pivotYear(await getSupabase(), fy.start);
  const decimals = currencyDecimals(fy.prefs.currency);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(fy.start, i));
  const heads = months.map(monthLabel);
  const income = rows.filter((r) => r.kind === "income");
  const expense = rows.filter((r) => r.kind === "expense");
  const sum = (rs: typeof rows, f: "totalMinor" | "avgMinor") => rs.reduce((s, r) => s + r[f], 0n);
  const inM = sumYearRows(income);
  const exM = sumYearRows(expense);
  const netM = inM.map((v, i) => v - (exM[i] ?? 0n));
  const totalIn = sum(income, "totalMinor");
  const totalOut = sum(expense, "totalMinor");
  const csv = yearCsv(
    rows,
    {
      category: t("category"),
      total: t("total"),
      avg: t("average"),
      net: t("net"),
      income: t("income"),
      expense: t("expense"),
    },
    heads,
    decimals,
  );
  const num = "text-right";
  const sticky = "sticky left-0 bg-card";

  const section = (title: string, rs: typeof rows, tm: bigint[], kind: "income" | "expense") => (
    <Fragment>
      {rs.map((r) => (
        <TableRow key={r.categoryId} className="h-11">
          <TableCell className={`${sticky} font-medium whitespace-nowrap`}>
            <Link
              href={withQuery("/transactions", { category: r.categoryId, kind })}
              aria-label={t("viewTransactions", { name: r.categoryName })}
              className="hover:underline"
            >
              {r.categoryName}
            </Link>
          </TableCell>
          {r.monthTotalsMinor.map((v, i) => (
            <TableCell key={months[i]} className={num}>
              {v === 0n ? "-" : <AmountText minor={v} compact className="justify-end" />}
            </TableCell>
          ))}
          <TableCell className={num}>
            <AmountText minor={r.totalMinor} compact className="justify-end" />
          </TableCell>
          <TableCell className={num}>
            <AmountText minor={r.avgMinor} compact className="justify-end" />
          </TableCell>
        </TableRow>
      ))}
      <TableRow className="h-11 border-t font-semibold">
        <TableHead scope="row" className={`${sticky} whitespace-nowrap`}>
          {title}
        </TableHead>
        {tm.map((v, i) => (
          <TableCell key={months[i]} className={num}>
            <AmountText minor={v} compact className="justify-end" />
          </TableCell>
        ))}
        <TableCell className={num}>
          <AmountText minor={sum(rs, "totalMinor")} compact className="justify-end" />
        </TableCell>
        <TableCell className={num}>
          <AmountText minor={sum(rs, "avgMinor")} compact className="justify-end" />
        </TableCell>
      </TableRow>
    </Fragment>
  );

  return (
    <>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatBlock
            label={t("yearIncome")}
            value={<AmountText minor={totalIn} kind="income" size="stat" compact />}
          />
          <StatBlock
            label={t("yearSpent")}
            value={<AmountText minor={totalOut} kind="expense" size="stat" compact />}
          />
          <StatBlock label={t("yearNet")} value={<Net v={totalIn - totalOut} size="stat" />} />
        </div>
      </Card>
      {rows.length === 0 ? (
        <Card>
          <EmptyState message={t("yearNoData")} />
        </Card>
      ) : (
        <TableCard csv={csv} filename={`year-${fy.start}.csv`}>
          <Table aria-label={t("tableLabel")} className="min-w-[1100px]">
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className={sticky}>
                  {t("category")}
                </TableHead>
                {heads.map((h, i) => (
                  <TableHead key={months[i]} scope="col" className={num}>
                    {h}
                  </TableHead>
                ))}
                <TableHead scope="col" className={num}>
                  {t("total")}
                </TableHead>
                <TableHead scope="col" className={num}>
                  {t("average")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {section(t("incomeRows"), income, inM, "income")}
              {section(t("expenseRows"), expense, exM, "expense")}
              <TableRow className="h-11 border-t font-semibold">
                <TableHead scope="row" className={sticky}>
                  {t("net")}
                </TableHead>
                {netM.map((v, i) => (
                  <TableCell key={months[i]} className={num}>
                    <Net v={v} />
                  </TableCell>
                ))}
                <TableCell className={num}>
                  <Net v={totalIn - totalOut} />
                </TableCell>
                <TableCell className={num}>
                  <Net v={sum(income, "avgMinor") - sum(expense, "avgMinor")} />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableCard>
      )}
    </>
  );
}
