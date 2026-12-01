import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  Landmark,
  PiggyBank,
  Scale,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";

export default async function ReportsPage() {
  const [t, t2] = await Promise.all([
    getTranslations("webReports"),
    getTranslations("webReports2"),
  ]);
  const reports = [
    {
      href: "/reports/categories",
      title: t("categoriesTitle"),
      body: t("categoriesDescription"),
      Icon: BarChart3,
    },
    {
      href: "/reports/cash-flow",
      title: t("cashFlowTitle"),
      body: t("cashFlowDescription"),
      Icon: TrendingUp,
    },
    {
      href: "/reports/members",
      title: t2("membersTitle"),
      body: t2("membersQuestion"),
      Icon: Users,
    },
    {
      href: "/reports/income",
      title: t2("incomeTitle"),
      body: t2("incomeQuestion"),
      Icon: PiggyBank,
    },
    {
      href: "/reports/daily",
      title: t2("dailyTitle"),
      body: t2("dailyQuestion"),
      Icon: CalendarDays,
    },
    { href: "/reports/debts", title: t2("debtsTitle"), body: t2("debtsQuestion"), Icon: Landmark },
    {
      href: "/reports/unlogged",
      title: t2("unloggedTitle"),
      body: t2("unloggedQuestion"),
      Icon: Scale,
    },
    {
      href: "/reports/budgets",
      title: t2("budgetsTitle"),
      body: t2("budgetsQuestion"),
      Icon: Target,
    },
    {
      href: "/reports/year",
      title: t2("yearTitle"),
      body: t2("yearQuestion"),
      Icon: CalendarRange,
    },
  ];
  return (
    <>
      <PageHeader title={t("title")} />
      <ul aria-label={t("listLabel")} className="grid gap-4 md:grid-cols-2">
        {reports.map(({ href, title, body, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="block h-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full transition-colors hover:bg-muted">
                <Icon aria-hidden="true" className="size-6 text-primary" strokeWidth={1.75} />
                <h2 className="text-section font-semibold">{title}</h2>
                <p className="text-small text-text-muted">{body}</p>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
