import { upcomingBills } from "@home-money/backend/api";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { DueBadge } from "@/components/due-badge";
import { EmptyState } from "@/components/empty-state";
import { Block, BlockError } from "@/components/overview/block";
import { DateText } from "@/components/overview/date-text";
import { dueHref } from "@/components/overview/map";
import { buttonVariants } from "@/components/ui/button";
import { getSupabase } from "@/lib/session";

/** Bills, EMIs and gold-loan dates due in the next 14 days. One RPC. */
export async function DueSoon() {
  const t = await getTranslations("webOverview2");
  let items: Awaited<ReturnType<typeof upcomingBills>>;
  try {
    items = await upcomingBills(await getSupabase(), 14);
  } catch {
    return <BlockError title={t("dueTitle")} />;
  }
  return (
    <Block title={t("dueTitle")} link={{ href: "/bills", label: t("viewBills") }}>
      {items.length === 0 ? (
        <EmptyState message={t("dueEmpty")} />
      ) : (
        <ul aria-label={t("dueTitle")} className="divide-y divide-border">
          {items.slice(0, 6).map((i) => (
            <li
              key={`${i.kind}-${i.itemId}-${i.dueOn}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate font-medium">
                  {i.kind === "bill"
                    ? i.name
                    : t(i.kind === "auction" ? "auctionOf" : "emiOf", { name: i.name })}
                </span>
                <span className="flex flex-wrap items-center gap-2 text-small text-text-muted">
                  <DueBadge days={i.daysLeft} kind={i.kind === "auction" ? "auction" : "due"} />
                  <DateText iso={i.dueOn} />
                </span>
              </div>
              {i.amountMinor !== null ? (
                <AmountText minor={i.amountMinor} size="md" />
              ) : (
                <span className="text-small text-text-muted">{t("amountVaries")}</span>
              )}
              <Link
                href={dueHref(i)}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {i.kind === "bill" ? t("markPaid") : t("open")}
                <span className="sr-only"> {i.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}
