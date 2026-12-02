import { budgetVsActual, listCategories } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { BudgetsPanelLazy as BudgetsPanel } from "@/components/plan/lazy";
import { SectionCard } from "@/components/settings/form-bits";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** Budget vs actual for the selected cycle. Budgets are stored per calendar month the cycle starts in. */
export async function BudgetsSection({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webPlan");
  const client = await getSupabase();
  let data: [
    Awaited<ReturnType<typeof budgetVsActual>>,
    Awaited<ReturnType<typeof listCategories>>,
  ];
  try {
    data = await Promise.all([
      budgetVsActual(client, { from: ctx.range.start, to: ctx.range.end }),
      listCategories(client, { kind: "expense" }),
    ]);
  } catch {
    return (
      <SectionCard title={t("budgets.title")}>
        <p role="alert" className="text-small text-text-muted">
          {t("loadFailed")}
        </p>
      </SectionCard>
    );
  }
  const [rows, categories] = data;
  return (
    <BudgetsPanel
      month={`${ctx.range.start.slice(0, 7)}-01`}
      rows={rows}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}
