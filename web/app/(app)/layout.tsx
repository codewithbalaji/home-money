import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppProviders } from "@/components/app-providers";
import { QuickAddHost } from "@/components/quick-add/host";
import { AppShell } from "@/components/shell/app-shell";
import { DeletionBanner } from "@/components/shell/deletion-banner";
import { ThemeSync } from "@/components/theme-sync";
import { purgeDateLabel } from "@/lib/deletion";
import { prefsFromContext } from "@/lib/prefs";
import { getAppContext } from "@/lib/session";
import { SettingsProvider } from "@/lib/settings";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ctx = await getAppContext();
  if (!ctx.user) redirect("/login");
  if (!ctx.my) redirect("/onboarding");
  const prefs = prefsFromContext(ctx.my);
  return (
    <AppProviders>
      <SettingsProvider prefs={prefs}>
        <ThemeSync theme={ctx.my.preferences?.theme ?? "system"} />
        <AppShell
          userLabel={ctx.user.email ?? ""}
          banner={
            ctx.my.deletionRequestedAt ? (
              <DeletionBanner
                isAdmin={ctx.my.member.role === "admin"}
                dateLabel={purgeDateLabel(ctx.my.deletionRequestedAt, prefs)}
              />
            ) : null
          }
        >
          {children}
        </AppShell>
        <QuickAddHost
          defaults={{
            memberId: ctx.my.member.id,
            walletId: ctx.my.preferences?.default_wallet_id ?? "",
            paymentMethod: ctx.my.preferences?.default_payment_method ?? "upi",
            timezone: prefs.timezone,
          }}
        />
      </SettingsProvider>
    </AppProviders>
  );
}
