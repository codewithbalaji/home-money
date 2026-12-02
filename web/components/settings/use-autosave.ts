"use client";

import { useState, useTransition } from "react";
import { updatePreferencesAction } from "@/app/(app)/settings/actions";
import { notify } from "./notify";
import type { PreferencesPatch } from "./schemas";

/** Optimistic preference saves: UI updates first, reverts + toasts on failure. */
export function useAutosave<S extends object>(
  initial: S,
  toPatch: (change: Partial<S>) => PreferencesPatch,
  savedText: string,
  onApplied?: (change: Partial<S>) => void,
) {
  const [state, setState] = useState(initial);
  const [, startTransition] = useTransition();

  function set(change: Partial<S>) {
    const before = state;
    setState((s) => ({ ...s, ...change }));
    onApplied?.(change);
    startTransition(async () => {
      const r = await updatePreferencesAction(toPatch(change));
      if (r.ok) {
        notify("success", savedText);
      } else {
        setState(before);
        const first = r.error ?? Object.values(r.fieldErrors ?? {})[0];
        if (first) notify("error", first);
      }
    });
  }
  return [state, set] as const;
}
