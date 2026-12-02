import type { ReactNode } from "react";

export interface BarRow {
  key: string;
  label: ReactNode;
  /** Right-aligned value (usually an AmountText). */
  value: ReactNode;
  /** Plain number driving the bar length. */
  weight: number;
  /** Text for screen readers, e.g. "Grocery, 38% of spending". */
  description?: string;
}

/**
 * Sorted horizontal bars in plain HTML (no chart library). Each row is label + bar + exact amount,
 * so the amount text is the accessible alternative. Bars use the neutral outflow token.
 */
export function Bars({ rows, label }: { rows: BarRow[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.weight));
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-base">
            <div className="flex min-w-0 items-center gap-2">{r.label}</div>
            {r.value}
          </div>
          <div aria-hidden="true" className="h-2 rounded-sm bg-muted">
            <div
              className="h-2 rounded-sm bg-outflow"
              style={{ width: `${Math.max(2, Math.round((r.weight / max) * 100))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
