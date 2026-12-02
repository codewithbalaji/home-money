import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { pctChange } from "@/lib/format";

/** Change vs last period: arrow + percent (never colour-only). */
export async function ChangeCell({ cur, prev }: { cur: bigint; prev: bigint | null }) {
  const t = await getTranslations("webReports");
  const d = prev === null ? null : pctChange(cur, prev);
  if (d === null) return <span className="text-text-muted">{t("newCategory")}</span>;
  const Icon = d.direction === "up" ? ArrowUp : d.direction === "down" ? ArrowDown : Minus;
  return (
    <span className="inline-flex items-center justify-end gap-1">
      <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
      {d.direction === "flat" ? t("same") : `${d.percent}%`}
    </span>
  );
}
