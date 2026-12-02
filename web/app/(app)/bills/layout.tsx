import type { ReactNode } from "react";

import { RouteIntl } from "@/components/route-intl";

export default function BillsLayout({ children }: { children: ReactNode }) {
  return (
    <RouteIntl namespaces={["webBills", "webLoans", "webDue", "webUi", "validation"]}>
      {children}
    </RouteIntl>
  );
}
