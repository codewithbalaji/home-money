export type AuthRoute = "loading" | "offline" | "(auth)" | "(onboarding)" | "(tabs)";

export interface RouteSession {
  userId: string;
}
export interface RouteMember {
  householdId: string;
}

/**
 * Which top-level group the user belongs in.
 * `session === undefined` means the session is still being restored; `member === undefined` means
 * the member lookup is in flight; `member === null` means the user has no `members` row yet.
 * `unreachable`: signed in, but the member lookup cannot run (offline) and nothing is cached, so show
 * a retry screen rather than a splash that never ends.
 */
export function resolveRoute(
  session: RouteSession | null | undefined,
  member: RouteMember | null | undefined,
  unreachable = false,
): AuthRoute {
  if (session === undefined) return "loading";
  if (session === null) return "(auth)";
  if (member === undefined) return unreachable ? "offline" : "loading";
  if (member === null) return "(onboarding)";
  return "(tabs)";
}
