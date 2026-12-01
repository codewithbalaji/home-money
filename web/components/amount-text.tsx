"use client";

import type { TxKind } from "@home-money/backend/money";
import { ArrowLeftRight } from "lucide-react";

import { type AmountPrefs, formatAmount } from "@/lib/amount";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "text-small",
  md: "text-base",
  lg: "text-section",
  stat: "text-stat leading-[1.2]",
  hero: "text-hero leading-[1.2]",
} as const;

export interface AmountViewProps {
  minor: bigint | number;
  prefs: AmountPrefs;
  kind?: TxKind;
  compact?: boolean;
  size?: keyof typeof SIZES;
  className?: string;
}

/**
 * Presentational amount (prefs passed in). Rules: expense `−` in text colour, income `+` in `income`,
 * transfer muted with a ⇄ icon, hide-amounts renders `₹ •••`. Amounts are tabular-nums.
 */
export function AmountView({
  minor,
  prefs,
  kind,
  compact,
  size = "md",
  className,
}: AmountViewProps) {
  const tone =
    kind === "income" ? "text-income" : kind === "transfer" ? "text-text-muted" : "text-text";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-semibold whitespace-nowrap tabular-nums",
        SIZES[size],
        tone,
        className,
      )}
    >
      {kind === "transfer" && !prefs.hide_amounts ? (
        <ArrowLeftRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
      ) : null}
      {formatAmount(minor, { prefs, kind, compact })}
    </span>
  );
}

export type AmountTextProps = Omit<AmountViewProps, "prefs">;

/** Money from the member's settings (currency, number system, hide-amounts). Use inside the app shell. */
export function AmountText(props: AmountTextProps) {
  const { prefs } = useSettings();
  return <AmountView {...props} prefs={prefs} />;
}
