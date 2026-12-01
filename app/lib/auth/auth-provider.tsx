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
  route: AuthRoute;
  signOut: () => Promise<void>;
  refreshMember: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** One round trip: my own `members` row (RLS limits it to me). */
async function fetchMember(userId: string): Promise<Member | null> {
  // TODO(types): column names follow docs/DATA_MODEL.md; re-check once Database types are exported.
  const { data, error } = await getSupabase()
    .from("members")
    .select("id, household_id, display_name")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: String(data.id),
    householdId: String(data.household_id),
    displayName: (data.display_name as string | null) ?? null,
  };
}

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
  const memberQuery = useQuery({
    queryKey: ["member", userId],
    queryFn: () => fetchMember(userId as string), // enabled only when userId is set
    enabled: !!userId,
  });

  const member: Member | null | undefined = !userId
    ? null
    : memberQuery.data !== undefined
      ? memberQuery.data
      : undefined;

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    queryClient.clear();
  }, [queryClient]);

  const refreshMember = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["member"] });
  }, [queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      member,
      route: resolveRoute(
        session === undefined ? undefined : session && { userId: session.user.id },
        member,
      ),
      signOut,
      refreshMember,
    }),
    [session, member, signOut, refreshMember],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
