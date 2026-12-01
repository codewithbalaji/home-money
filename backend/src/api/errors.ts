import type { PostgrestError } from "@supabase/supabase-js";

export type ApiErrorCode =
  | "not_authenticated"
  | "already_in_household"
  | "invalid_argument"
  | "invalid_invite_code"
  | "invite_expired"
  | "invite_used"
  | "not_admin"
  | "not_in_household"
  | "currency_locked"
  | "bill_inactive" // mark_bill_paid on a deactivated bill
  | "debt_closed" // payment on a closed debt
  | "invalid_split" // principal + interest != amount
  | "split_sum_mismatch" // trigger: split does not add up to the transaction amount
  | "split_requires_debt"
  | "debt_change_blocked" // cannot re-link a payment to another debt
  | "principal_exceeds_outstanding"
  | "no_gap" // adjust_balance_check without a positive gap
  | "already_adjusted"
  | "name_mismatch" // request_household_deletion: typed name differs
  | "last_admin" // cannot demote/deactivate/remove the last active admin
  | "forbidden" // RLS / privilege (SQLSTATE 42501)
  | "constraint_violation" // check constraint (23514)
  | "invalid_reference" // foreign key (23503)
  | "conflict" // unique (23505)
  | "not_found"
  | "unknown";

const RPC_CODES: readonly ApiErrorCode[] = [
  "not_authenticated",
  "already_in_household",
  "invalid_argument",
  "invalid_invite_code",
  "invite_expired",
  "invite_used",
  "not_admin",
  "not_in_household",
  "not_found",
  "bill_inactive",
  "debt_closed",
  "invalid_split",
  "split_sum_mismatch",
  "split_requires_debt",
  "debt_change_blocked",
  "principal_exceeds_outstanding",
  "no_gap",
  "already_adjusted",
  "last_admin",
  "name_mismatch",
];

/** Typed error thrown by every `./api` function. `code` is stable; `message` is for logs, not UI. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  override readonly cause?: unknown;

  constructor(code: ApiErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.cause = cause;
  }
}

type ErrorLike = Pick<PostgrestError, "code" | "message">;

export function toApiError(error: ErrorLike): ApiError {
  const msg = error.message ?? "";
  const rpc = RPC_CODES.find((c) => msg === c || msg.startsWith(`${c}:`));
  if (rpc) return new ApiError(rpc, msg, error);
  if (msg.startsWith("only an admin can change role")) return new ApiError("not_admin", msg, error);
  if (msg.startsWith("currency cannot be changed"))
    return new ApiError("currency_locked", msg, error);
  switch (error.code) {
    case "42501":
      return new ApiError("forbidden", msg, error);
    case "23514":
      return new ApiError("constraint_violation", msg, error);
    case "23503":
      return new ApiError("invalid_reference", msg, error);
    case "23505":
      return new ApiError("conflict", msg, error);
    case "PGRST116":
      return new ApiError("not_found", msg, error);
    default:
      return new ApiError("unknown", msg, error);
  }
}

/** Unwrap a supabase-js `{ data, error }` result or throw ApiError. */
export function unwrap<T>(result: { data: T | null; error: ErrorLike | null }): T {
  if (result.error) throw toApiError(result.error);
  if (result.data === null) throw new ApiError("not_found", "No data returned");
  return result.data;
}

/** Like `unwrap` but null data is a valid result. */
export function unwrapNullable<T>(result: { data: T | null; error: ErrorLike | null }): T | null {
  if (result.error) throw toApiError(result.error);
  return result.data;
}
