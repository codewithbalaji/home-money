import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  /** One sentence. */
  message: string;
  /** One action (a `<Button>`). */
  action?: ReactNode;
  className?: string;
}

/** No illustration. One sentence, one action. */
export function EmptyState({ message, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-start gap-3 py-8", className)}>
      <p className="text-base text-text-muted">{message}</p>
      {action}
    </div>
  );
}
