import type { ReactNode } from "react";

import { RouteIntl } from "@/components/route-intl";
import { SettingsNav } from "@/components/settings/settings-nav";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <SettingsNav />
      <div className="flex max-w-2xl min-w-0 flex-col gap-6">
        <RouteIntl namespaces={["webSettings", "webData", "webP4", "webUi", "validation"]}>
          {children}
        </RouteIntl>
      </div>
    </div>
  );
}
