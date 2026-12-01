import { resolvePrefs } from "@home-money/backend/locale";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppProviders } from "@/components/app-providers";
import { AppShell } from "@/components/shell/app-shell";
import { getSessionContext } from "@/lib/session";
import { SettingsProvider } from "@/lib/settings";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ctx = await getSessionContext();
  if (!ctx.user) redirect("/login");
  if (!ctx.hasMember) redirect("/onboarding");
  // TODO: resolvePrefs(member prefs, household settings) once my_context() returns them.
  const prefs = resolvePrefs();
  return (
    <AppProviders>
      <SettingsProvider prefs={prefs}>
        <AppShell userLabel={ctx.user.email ?? ""}>{children}</AppShell>
      </SettingsProvider>
    </AppProviders>
  );
}
