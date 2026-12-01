import type { ReactNode } from "react";

import { RouteIntl } from "@/components/route-intl";

export default function Layout({ children }: { children: ReactNode }) {
  return <RouteIntl namespaces={["webPlan", "webUi", "validation"]}>{children}</RouteIntl>;
}
