import { listCategories } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { CategoriesPanel } from "@/components/settings/categories-panel";
import { apiClient, requireContext } from "@/components/settings/server";
import { PageHeader } from "@/components/shell/page-header";

export default async function CategoriesPage() {
  const [, t] = await Promise.all([requireContext(), getTranslations("webSettings")]);
  const categories = await listCategories(await apiClient(), { includeArchived: true });
  return (
    <>
      <PageHeader title={t("nav.categories")} />
      <CategoriesPanel
        categories={categories.map((c) => ({
          id: c.id,
          kind: c.kind,
          name: c.name,
          groupKey: c.groupKey,
          icon: c.icon,
          isArchived: c.isArchived,
        }))}
      />
    </>
  );
}
