export type AuthRoute = "loading" | "(auth)" | "(onboarding)" | "(tabs)";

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
 */
export function resolveRoute(
  session: RouteSession | null | undefined,
  member: RouteMember | null | undefined,
): AuthRoute {
  if (session === undefined) return "loading";
  if (session === null) return "(auth)";
  if (member === undefined) return "loading";
  if (member === null) return "(onboarding)";
  return "(tabs)";
}
