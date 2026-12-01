import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { MutationCache, QueryClient } from "@tanstack/react-query";
import {
  type PersistedClient,
  PersistQueryClientProvider,
} from "@tanstack/react-query-persist-client";
import type { ReactNode } from "react";
import { deserializeCache, serializeCache } from "./cache-serializer";
import {
  invalidateAfterWrite,
  markQueued,
  registerOfflineDefaults,
  reportQueueFailure,
  setupOnlineManager,
} from "./offline/queue";

const DAY = 24 * 60 * 60 * 1000;

export function createQueryClient() {
  const client = new QueryClient({
    mutationCache: new MutationCache({
      // A queued write the server rejected on replay: tell the user (toast with Retry).
      onError: (error, _vars, _ctx, mutation) => reportQueueFailure(error, mutation),
    }),
    defaultOptions: {
      // gcTime must be >= persister maxAge or restored data is dropped.
      queries: { staleTime: 30_000, gcTime: 7 * DAY, retry: 1 },
      mutations: { gcTime: 7 * DAY },
    },
  });
  // Writes made offline pause (default networkMode); remember them so a failed replay is reported.
  client.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "pause") markQueued(event.mutation);
  });
  registerOfflineDefaults(client);
  return client;
}

const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "home-money-query-cache",
  serialize: (client) => serializeCache(client),
  deserialize: (text) => deserializeCache(text) as PersistedClient,
});
setupOnlineManager();
const queryClient = createQueryClient();

/** Persisted cache: the app opens on last-known data and refreshes in the background. */
export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: 7 * DAY, buster: "v2" }}
      onSuccess={() => {
        // Writes queued before the app closed: replay them now (in order), then refresh.
        for (const m of queryClient.getMutationCache().getAll()) markQueued(m);
        queryClient
          .resumePausedMutations()
          .then(() => invalidateAfterWrite(queryClient))
          .catch(() => {});
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
