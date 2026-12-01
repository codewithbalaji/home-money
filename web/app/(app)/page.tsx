import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { AddButton } from "@/components/shell/add-button";
import { PageHeader } from "@/components/shell/page-header";
import { PeriodPicker } from "@/components/shell/period-picker";
import { Card } from "@/components/ui/card";

/** Overview placeholder: the data blocks are built on top of this shell. */
export default async function OverviewPage() {
  const [nav, shell] = await Promise.all([getTranslations("webNav"), getTranslations("webShell")]);
  return (
    <>
      <PageHeader title={nav("overview")} periodPicker={<PeriodPicker />} add={<AddButton />} />
      <Card>
        <EmptyState message={shell("overviewPlaceholder")} />
      </Card>
    </>
  );
}
