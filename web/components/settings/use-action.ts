"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "./action-result";
import { notify } from "./notify";

/** Runs a Server Action in a transition; tracks field errors + form error; toasts on success. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | undefined>();

  function run<T>(
    action: () => Promise<ActionResult<T>>,
    opts: {
      success?: string;
      onOk?: (data: T) => void;
      onFail?: () => void;
      toastError?: boolean;
    } = {},
  ) {
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        setFieldErrors({});
        setError(undefined);
        if (opts.success) notify("success", opts.success);
        opts.onOk?.((r as { data: T }).data);
      } else {
        setFieldErrors(r.fieldErrors ?? {});
        setError(r.error);
        if (r.error && opts.toastError) notify("error", r.error);
        opts.onFail?.();
      }
    });
  }
  return {
    run,
    pending,
    fieldErrors,
    error,
  };
}
