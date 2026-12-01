import type { CategoryColorToken } from "@home-money/backend/design";

/** Category `group_key` -> palette token (docs/DESIGN.md). Unknown groups fall back to "other". */
export function categoryColor(groupKey: string | null | undefined): CategoryColorToken {
  switch (groupKey) {
    case "home":
    case "food":
    case "transport":
    case "loans":
    case "education":
    case "personal":
    case "health":
    case "functions":
    case "gold":
      return `cat-${groupKey}`;
    default:
      return "cat-other";
  }
}
