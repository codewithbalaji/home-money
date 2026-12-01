/** Mutation keys of everything that can be queued offline. All share the `offline` prefix. */
export const OFFLINE = {
  create: ["offline", "tx-create"],
  update: ["offline", "tx-update"],
  remove: ["offline", "tx-remove"],
  restore: ["offline", "tx-restore"],
  markPaid: ["offline", "bill-mark-paid"],
  recordPayment: ["offline", "debt-payment"],
} as const;

/** Queued writes run one at a time, in order (an edit never overtakes its own create). */
export const OFFLINE_SCOPE = { id: "offline-queue" } as const;

export type OfflineKey = (typeof OFFLINE)[keyof typeof OFFLINE];
