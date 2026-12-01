/**
 * Money at the API boundary. PostgREST returns `bigint` columns as JSON numbers; our domain type
 * is `bigint` minor units (see src/money/money.ts). Inputs accept `bigint`, outputs return `bigint`.
 * Amounts above Number.MAX_SAFE_INTEGER minor units cannot be sent as JSON numbers and are rejected.
 */
import { ApiError } from "./errors";

export function fromDb(n: number): bigint;
export function fromDb(n: number | null): bigint | null;
export function fromDb(n: number | null): bigint | null {
  return n === null ? null : BigInt(n);
}

export function toDb(b: bigint): number;
export function toDb(b: bigint | undefined): number | undefined;
export function toDb(b: bigint | null): number | null;
export function toDb(b: bigint | null | undefined): number | null | undefined;
export function toDb(b: bigint | null | undefined): number | null | undefined {
  if (b === null || b === undefined) return b;
  if (b > BigInt(Number.MAX_SAFE_INTEGER) || b < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new ApiError("invalid_argument", "Amount too large");
  }
  return Number(b);
}
