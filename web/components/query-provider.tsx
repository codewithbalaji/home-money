"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

// One client per browser tab. Only the lazy dialogs and the transactions table need TanStack Query,
// so the provider lives here (not in AppProviders) to keep it out of every page's first-load JS.
let client: QueryClient | undefined;
function getClient() {
  client ??= new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  });
  return client;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={getClient()}>{children}</QueryClientProvider>;
}
