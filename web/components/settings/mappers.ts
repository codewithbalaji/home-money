import type { DateFormat, NumberSystem, TimeFormat, WeekStart } from "@home-money/backend/locale";
import { CATEGORY_ICON_NAMES } from "@/components/category-icon";

/** Preset/ResolvedPrefs spelling <-> the database enum labels (member_preferences). */
export const DATE_FORMAT_TO_DB = {
  "DD/MM/YYYY": "DMY_SLASH",
  "DD-MM-YYYY": "DMY_DASH",
  "D MMM YYYY": "D_MON_Y",
  "MM/DD/YYYY": "MDY_SLASH",
  "YYYY-MM-DD": "YMD_ISO",
} as const satisfies Record<DateFormat, string>;
export type DbDateFormat = (typeof DATE_FORMAT_TO_DB)[DateFormat];
export const DB_DATE_FORMATS = Object.values(DATE_FORMAT_TO_DB) as DbDateFormat[];

export function dbToDateFormat(db: DbDateFormat): DateFormat {
  const found = (Object.keys(DATE_FORMAT_TO_DB) as DateFormat[]).find(
    (k) => DATE_FORMAT_TO_DB[k] === db,
  );
  return found ?? "DD/MM/YYYY";
}

export const TIME_FORMAT_TO_DB: Record<TimeFormat, "h12" | "h24"> = { "12h": "h12", "24h": "h24" };
export const NUMBER_SYSTEM_TO_DB: Record<NumberSystem, NumberSystem> = {
  indian: "indian",
  international: "international",
};

/** households.week_start is 0 = Sunday ... 6 = Saturday. */
export const WEEK_START_TO_INT: Record<WeekStart, number> = { sunday: 0, monday: 1, saturday: 6 };

export function weekStartToInt(w: WeekStart): number {
  return WEEK_START_TO_INT[w];
}

/** Postgres `time` ("21:00:00") -> `<input type="time">` value ("21:00"). */
export function toTimeInput(t: string | null | undefined): string {
  return t ? t.slice(0, 5) : "";
}

/** `<input type="time">` value -> value the API accepts; empty means "not set". */
export function fromTimeInput(v: string): string | null {
  return /^\d{2}:\d{2}$/.test(v) ? v : null;
}

/** Member colour tokens a person can pick. Full class strings so Tailwind sees them. */
export const MEMBER_COLORS = [
  { token: "cat-home", swatch: "bg-cat-home" },
  { token: "cat-food", swatch: "bg-cat-food" },
  { token: "cat-transport", swatch: "bg-cat-transport" },
  { token: "cat-loans", swatch: "bg-cat-loans" },
  { token: "cat-education", swatch: "bg-cat-education" },
  { token: "cat-personal", swatch: "bg-cat-personal" },
  { token: "cat-health", swatch: "bg-cat-health" },
  { token: "cat-functions", swatch: "bg-cat-functions" },
  { token: "cat-gold", swatch: "bg-cat-gold" },
  { token: "cat-other", swatch: "bg-cat-other" },
] as const;

/** Category group -> colour token for `CategoryIcon` (groups without a hue use "cat-other"). */
export function groupColor(groupKey: string): (typeof MEMBER_COLORS)[number]["token"] {
  const token = `cat-${groupKey}`;
  return MEMBER_COLORS.find((c) => c.token === token)?.token ?? "cat-other";
}

/** Keeps at most one emoji-ish grapheme. */
export function firstGrapheme(s: string): string {
  const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  for (const part of seg.segment(s.trim())) return part.segment;
  return "";
}

/** Swap `id` with its neighbour and renumber; returns only rows whose sort_order changes. */
export function reorder(
  rows: { id: string; sortOrder: number }[],
  id: string,
  dir: "up" | "down",
): { id: string; sortOrder: number }[] {
  const i = rows.findIndex((r) => r.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return [];
  const next = [...rows];
  const a = next[i];
  const b = next[j];
  if (!a || !b) return [];
  next[i] = b;
  next[j] = a;
  const changes: { id: string; sortOrder: number }[] = [];
  next.forEach((r, idx) => {
    const sortOrder = (idx + 1) * 10;
    if (r.sortOrder !== sortOrder) changes.push({ id: r.id, sortOrder });
  });
  return changes;
}

export { CATEGORY_ICON_NAMES };
