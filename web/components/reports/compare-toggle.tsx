"use client";

import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";

/** "Compare with previous period": on by default, `?compare=0` turns it off. */
export function CompareToggle() {
  const t = useTranslations("webReports");
  const [compare, setCompare] = useQueryState(
    "compare",
    parseAsString.withOptions({ shallow: false }),
  );
  const on = compare !== "0";
  return (
    <label className="flex min-h-10 items-center gap-2 text-small">
      <input
        type="checkbox"
        className="size-4 accent-primary"
        checked={on}
        onChange={(e) => void setCompare(e.target.checked ? null : "0")}
      />
      {t("compare")}
    </label>
  );
}
