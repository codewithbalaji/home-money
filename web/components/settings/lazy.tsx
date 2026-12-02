"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

// Import UI (zod, parsing) and the confirm flow are only needed on /settings/data after first paint.
export const CsvImportLazy = dynamic(() => import("./csv-import").then((m) => m.CsvImport), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});
export const DangerZoneLazy = dynamic(() => import("./danger-zone").then((m) => m.DangerZone), {
  ssr: false,
  loading: () => <Skeleton className="h-40 w-full" />,
});
export const BalanceCheckDialogLazy = dynamic(
  () => import("./balance-check").then((m) => m.BalanceCheckDialog),
  { ssr: false, loading: () => <Skeleton className="h-9 w-28" /> },
);
