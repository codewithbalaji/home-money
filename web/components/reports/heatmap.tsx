"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { useSettings } from "@/lib/settings";

export interface HeatmapCell {
  day: string;
  row: number;
  col: number;
  totalMinor: string; // bigint as string (props must be serialisable)
  level: 0 | 1 | 2 | 3 | 4;
}

/** Flat single-hue steps from the primary token (no gradients). */
const STEP = [0, 22, 42, 66, 92];
const fill = (level: number) =>
  level === 0
    ? "var(--surface-muted)"
    : `color-mix(in srgb, var(--primary) ${STEP[level]}%, var(--surface))`;

/**
 * Calendar heatmap: one square per day, weeks as columns. The amount shows on hover or keyboard
 * focus in the line below (and every number is in the table next to it).
 */
export function Heatmap({ cells, cols }: { cells: HeatmapCell[]; cols: number }) {
  const t = useTranslations("webReports2");
  const { money, date } = useSettings();
  const [active, setActive] = useState<HeatmapCell | null>(null);
  const text = (c: HeatmapCell) =>
    t("heatmapDay", { date: date(c.day), amount: money(BigInt(c.totalMinor)) });
  return (
    <div className="flex flex-col gap-3">
      <fieldset
        aria-label={t("heatmapLabel")}
        className="m-0 grid gap-1 overflow-x-auto border-0 p-0 pb-1"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(20px, 1fr))`,
          gridTemplateRows: "repeat(7, 20px)",
        }}
      >
        {cells.map((c) => (
          <button
            key={c.day}
            type="button"
            aria-label={text(c)}
            onMouseEnter={() => setActive(c)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(c)}
            onBlur={() => setActive(null)}
            className="rounded-sm border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ gridColumn: c.col + 1, gridRow: c.row + 1, background: fill(c.level) }}
          />
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2 text-small">
        <p aria-live="polite" className="min-h-5 text-text-muted">
          {active ? text(active) : t("heatmapNone")}
        </p>
        <div className="flex items-center gap-1 text-text-muted" aria-hidden="true">
          {t("heatmapLess")}
          {[0, 1, 2, 3, 4].map((l) => (
            <span
              key={l}
              className="size-4 rounded-sm border border-border"
              style={{ background: fill(l) }}
            />
          ))}
          {t("heatmapMore")}
        </div>
      </div>
    </div>
  );
}
