"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

// Recharts loads on the client after first paint (never in first-load JS).
const loading = () => <Skeleton className="h-60 w-full" />;

export const StackedBarChartLazy = dynamic(
  () => import("./report-charts").then((m) => m.StackedBarChart),
  { ssr: false, loading },
);

export const DebtLineChartLazy = dynamic(
  () => import("./report-charts").then((m) => m.DebtLineChart),
  { ssr: false, loading },
);
