import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface StatBlockProps {
  label: string;
  /** Usually an `<AmountText size="stat" compact />`. */
  value: ReactNode;
  /** e.g. `{ direction: "up", text: "3% vs Nov" }` - text is already translated. Never colour-only: arrow + text. */
  delta?: { direction: "up" | "down" | "flat"; text: string };
  className?: string;
}

const ARROWS = { up: ArrowUp, down: ArrowDown, flat: Minus } as const;

export function StatBlock({ label, value, delta, className }: StatBlockProps) {
  const Arrow = delta ? ARROWS[delta.direction] : null;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <p className="text-small text-text-muted">{label}</p>
      <div>{value}</div>
      {delta && Arrow ? (
        <p className="flex items-center gap-1 text-small text-text-muted">
          <Arrow aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {delta.text}
        </p>
      ) : null}
    </div>
  );
}
