/** Toasts without shipping sonner in the route's first-load JS (the Toaster itself is already lazy). */
export function notify(kind: "success" | "error", message: string): void {
  void import("sonner").then(({ toast }) => toast[kind](message));
}
