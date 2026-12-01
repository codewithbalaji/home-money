import { getTranslations } from "next-intl/server";

import { cancelDeletionFormAction } from "@/app/(app)/settings/data-actions";
import { Button } from "@/components/ui/button";

/** Site-wide notice while the household is scheduled for deletion. Admins can cancel; members see the date. */
export async function DeletionBanner({
  isAdmin,
  dateLabel,
}: {
  isAdmin: boolean;
  dateLabel: string;
}) {
  const t = await getTranslations("webP4.banner");
  return (
    <section
      aria-label={t("label")}
      data-testid="deletion-banner"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-danger bg-surface px-4 py-3 text-small lg:px-6"
    >
      <p className="min-w-0 flex-1 text-foreground">
        {isAdmin ? t("adminText", { date: dateLabel }) : t("memberText", { date: dateLabel })}
      </p>
      {isAdmin ? (
        <form action={cancelDeletionFormAction}>
          <Button type="submit" size="sm" variant="outline">
            {t("cancel")}
          </Button>
        </form>
      ) : null}
    </section>
  );
}
