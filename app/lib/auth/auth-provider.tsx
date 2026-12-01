import { getMyContext, type MyContext } from "@home-money/backend/api";
import type { Session } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { unregisterDeviceForPush } from "../notifications/push";
import { getSupabase } from "../supabase";
import { type AuthRoute, type RouteMember, resolveRoute } from "./route";

export interface Member extends RouteMember {
  id: string;
  displayName: string | null;
}

interface AuthState {
  /** undefined while restoring, null when signed out. */
  session: Session | null | undefined;
  member: Member | null | undefined;
  /** Household, settings, member and preferences (one `my_context` round trip, persisted offline). */
  context: MyContext | null;
  route: AuthRoute;
  signOut: () => Promise<void>;
  /** Re-run the context lookup (the offline retry screen). */
  retry: () => void;
  refreshMember: () => Promise<void>;
}

const UNREGISTER_TIMEOUT_MS = 4000;

/** Sign out: drop this device's push token first (best effort, bounded), then end the session. */
export async function runSignOut(deps: {
  unregister: () => Promise<void>;
  signOut: () => Promise<unknown>;
  clear: () => void;
}) {
  try {
    await Promise.race([
      deps.unregister(),
      new Promise<void>((resolve) => setTimeout(resolve, UNREGISTER_TIMEOUT_MS)),
    ]);
  } catch {
    // Never block sign-out on a push-token failure (offline, no permission, Expo Go).
  }
  await deps.signOut();
  deps.clear();
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => setSession((prev) => prev ?? data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const contextQuery = useQuery({
    queryKey: ["my-context"],
    queryFn: () => getMyContext(getSupabase()),
    enabled: !!userId,
    // Prefs change rarely and are edited in-app (which invalidates this); keep the cache fresh-ish.
    staleTime: 5 * 60_000,
  });
  const context = contextQuery.data ?? null;

  const member = useMemo<Member | null | undefined>(() => {
    if (!userId) return null;
    if (contextQuery.data === undefined) return undefined;
    if (contextQuery.data === null) return null;
    const m = contextQuery.data.member;
    return { id: m.id, householdId: m.household_id, displayName: m.display_name };
  }, [userId, contextQuery.data]);

  const signOut = useCallback(async () => {
    await runSignOut({
      unregister: unregisterDeviceForPush,
      signOut: () => getSupabase().auth.signOut(),
      clear: () => queryClient.clear(),
    });
  }, [queryClient]);
  const retry = useCallback(() => void contextQuery.refetch(), [contextQuery]);
  // Signed in but my_context cannot load (offline, nothing cached): show retry instead of the splash.
  const unreachable =
    !!userId &&
    contextQuery.data === undefined &&
    (contextQuery.isError || contextQuery.fetchStatus === "paused");

  const refreshMember = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["my-context"] });
    await queryClient.invalidateQueries({ queryKey: ["member"] });
  }, [queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      member,
      context,
      route: resolveRoute(
        session === undefined ? undefined : session && { userId: session.user.id },
        member,
        unreachable,
      ),
      signOut,
      retry,
      refreshMember,
    }),
    [session, member, context, signOut, retry, unreachable, refreshMember],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
