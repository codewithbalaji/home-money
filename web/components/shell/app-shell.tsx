import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { MobileNav } from "./mobile-nav";
import { SidebarContent } from "./sidebar-content";

/** Sidebar (>= 1024px) or top bar + drawer; content max 1280 centred. Pages render inside `children`. */
export async function AppShell({
  userLabel,
  banner,
  children,
}: {
  userLabel: string;
  /** Optional full-width notice above the page content. */
  banner?: ReactNode;
  children: ReactNode;
}) {
  const [app, nav] = await Promise.all([getTranslations("app"), getTranslations("webNav")]);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-on-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {nav("skipToContent")}
      </a>
      <aside className="sticky top-0 hidden h-dvh border-r border-border bg-surface p-4 lg:block">
        <SidebarContent userLabel={userLabel} />
      </aside>
      <MobileNav title={app("name")}>
        <SidebarContent userLabel={userLabel} />
      </MobileNav>
      <div className="min-w-0">
        {banner}
        <main id="main" className="mx-auto w-full max-w-[1280px] min-w-0 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
