import type { ReactNode } from "react";

import { RouteIntl } from "@/components/route-intl";

export default function LoansLayout({ children }: { children: ReactNode }) {
  return (
    <RouteIntl namespaces={["webBills", "webLoans", "webDue", "webUi", "validation"]}>
      {children}
    </RouteIntl>
  );
}
