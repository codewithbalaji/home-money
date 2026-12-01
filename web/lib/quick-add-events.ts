/** Window event used by the header "+ Add" button and the `n` shortcut. */
export const QUICK_ADD_EVENT = "hm:quick-add";
export function openQuickAdd(): void {
  window.dispatchEvent(new Event(QUICK_ADD_EVENT));
}

/** True when a key press should not trigger the global shortcut (typing in a field, modifiers). */
export function isTypingTarget(e: {
  target: EventTarget | null;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  const el = e.target as HTMLElement | null;
  if (!el?.tagName) return false;
  return (
    el.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) ||
    el.getAttribute?.("role") === "combobox"
  );
}
