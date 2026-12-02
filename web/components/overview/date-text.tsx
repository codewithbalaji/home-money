"use client";

import type { IsoDate } from "@home-money/backend/dates";

import { useSettings } from "@/lib/settings";

/** A date in the member's format (server blocks can't read preferences). */
export function DateText({ iso }: { iso: IsoDate }) {
  const { date } = useSettings();
  return <>{date(iso)}</>;
}
