import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import type { ReactNode } from "react";

const DAY = 24 * 60 * 60 * 1000;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // gcTime must be >= persister maxAge or restored data is dropped.
      queries: { staleTime: 30_000, gcTime: 7 * DAY, retry: 1 },
    },
  });
}

const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "home-money-query-cache",
});
const queryClient = createQueryClient();

/** Persisted cache: the app opens on last-known data and refreshes in the background. */
export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: 7 * DAY, buster: "v1" }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
