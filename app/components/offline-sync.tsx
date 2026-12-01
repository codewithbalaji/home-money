import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { onQueueFailure, retryQueued } from "../lib/offline/queue";
import { useToast } from "./toast";

/** Mount once under the toast + query providers: a queued write that failed on replay gets a Retry. */
export function OfflineSync() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  useEffect(
    () =>
      onQueueFailure((failure) =>
        toast.show({
          message: t("mobileP4.queued.failed"),
          actionLabel: t("mobileP4.queued.retry"),
          durationMs: 10_000,
          onAction: () => void retryQueued(qc, failure).catch(() => {}),
        }),
      ),
    [qc, t, toast],
  );
  return null;
}
