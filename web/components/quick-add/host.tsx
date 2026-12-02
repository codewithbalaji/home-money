"use client";

import { todayIn } from "@home-money/backend/dates";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { isTypingTarget, QUICK_ADD_EVENT } from "@/lib/quick-add-events";

import type { QuickAddDefaults } from "./dialog";

// The dialog (selects, tabs, mutation) loads on first use; it never counts toward first-load JS.
const loadDialog = () => import("./dialog");
const Dialog = dynamic(loadDialog, { ssr: false });

/** Mounted once in the app layout: opens Quick Add from the "+ Add" button or the `n` key. */
export function QuickAddHost({ defaults }: { defaults: QuickAddDefaults }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const show = () => {
      setMounted(true);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "n" && !e.defaultPrevented && !isTypingTarget(e)) {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener(QUICK_ADD_EVENT, show);
    window.addEventListener("keydown", onKey);
    // Warm the chunk once the page is idle so the first open is instant.
    const idle = (window as { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    if (idle) idle(() => void loadDialog());
    return () => {
      window.removeEventListener(QUICK_ADD_EVENT, show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!mounted) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      defaults={defaults}
      today={todayIn(defaults.timezone)}
    />
  );
}
