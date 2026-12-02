"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

export const GoalsPanelLazy = dynamic(() => import("./goals-panel").then((m) => m.GoalsPanel), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});

export const BudgetsPanelLazy = dynamic(
  () => import("./budgets-panel").then((m) => m.BudgetsPanel),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> },
);
