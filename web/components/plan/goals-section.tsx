import { goalProgress } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";
import { getDebts } from "@/components/plan/data";
import { GoalsPanelLazy as GoalsPanel } from "@/components/plan/lazy";
import { SectionCard } from "@/components/settings/form-bits";
import { getSupabase } from "@/lib/session";

/** Goal progress (RPC) plus the open loans a goal can be linked to. */
export async function GoalsSection() {
  const t = await getTranslations("webPlan");
  try {
    const [goals, debts] = await Promise.all([goalProgress(await getSupabase()), getDebts()]);
    return (
      <GoalsPanel
        goals={goals}
        debts={debts
          .filter((d) => d.status !== "closed")
          .map((d) => ({ id: d.debtId, name: d.name }))}
      />
    );
  } catch {
    return (
      <SectionCard title={t("goals.title")}>
        <p role="alert" className="text-small text-text-muted">
          {t("loadFailed")}
        </p>
      </SectionCard>
    );
  }
}
