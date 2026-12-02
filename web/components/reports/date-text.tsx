"use client";

import type { IsoDate } from "@home-money/backend/dates";

import { useSettings } from "@/lib/settings";

/** A calendar date in the member's date format. */
export function DateText({ iso }: { iso: IsoDate }) {
  const { date } = useSettings();
  return <span className="tabular-nums">{date(iso)}</span>;
}
