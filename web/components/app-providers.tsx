"use client";

import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

import { TooltipProvider } from "@/components/ui/tooltip";

/** nuqs + tooltips for authenticated routes only (keeps auth pages light). TanStack Query: see QueryProvider. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <NuqsAdapter>
      <TooltipProvider>{children}</TooltipProvider>
    </NuqsAdapter>
  );
}
