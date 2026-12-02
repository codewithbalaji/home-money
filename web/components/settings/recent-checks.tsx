"use client";

import { useTranslations } from "next-intl";

import { AmountText } from "@/components/amount-text";
import { DateText } from "@/components/overview/date-text";
import { Badge } from "@/components/ui/badge";

export interface CheckView {
  checkId: string;
  walletName: string;
  checkedOn: string;
  expectedMinor: bigint;
  actualMinor: bigint;
  gapMinor: bigint;
  resolution: "none" | "adjusted";
}

export function RecentChecks({ checks }: { checks: CheckView[] }) {
  const t = useTranslations("webSettings.balanceCheck");
  if (checks.length === 0) {
    return <p className="text-base text-text-muted">{t("noChecks")}</p>;
  }
  return (
    <ul aria-label={t("recent")} className="flex flex-col divide-y divide-border">
      {checks.map((c) => (
        <li key={c.checkId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <span className="min-w-0 flex-1 truncate">
            {c.walletName} · <DateText iso={c.checkedOn} />
          </span>
          {c.gapMinor === 0n ? (
            <Badge variant="income">{t("matchedBadge")}</Badge>
          ) : c.gapMinor > 0n ? (
            <span className="flex items-center gap-2">
              <AmountText minor={c.gapMinor} size="md" />
              <Badge variant={c.resolution === "adjusted" ? "neutral" : "warning"}>
                {c.resolution === "adjusted" ? t("bookedBadge") : t("missingBadge")}
              </Badge>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <AmountText minor={-c.gapMinor} size="md" />
              <Badge>{t("extraBadge")}</Badge>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
