import { ApiError } from "./http";

export const MAX_AMOUNT_RM = 100_000;

/** RM (number, up to 2 decimals) -> integer sen. Throws a 400 on bad input. */
export function toSen(rm: unknown, field: string, opts: { allowZero?: boolean } = {}): number {
  const n = typeof rm === "string" && rm.trim() !== "" ? Number(rm) : rm;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new ApiError(400, `${field} must be a number`);
  const sen = Math.round(n * 100);
  if (sen < 0 || (!opts.allowZero && sen === 0)) throw new ApiError(400, `${field} must be greater than 0`);
  if (sen > MAX_AMOUNT_RM * 100) throw new ApiError(400, `${field} is too large`);
  return sen;
}

/** Integer sen -> RM with 2 decimals, for API responses. */
export function toRM(sen: number): number {
  return Math.round(sen) / 100;
}
