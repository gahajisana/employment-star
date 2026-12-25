// Shared field checks for the CV section validators.
import type { FieldError } from "../../profile/job-intention";
import type { YearMonth } from "../types";

export type Res<T> = { ok: true; value: T } | { ok: false; error: FieldError };
export type FieldErrors = Record<string, FieldError>;

const required: FieldError = { key: "thisFieldIsRequired" };
const ok = <T>(value: T): Res<T> => ({ ok: true, value });
const fail = (error: FieldError): Res<never> => ({ ok: false, error });

/** Trims and collapses runs of spaces/tabs; newlines are kept. */
const clean = (v: unknown) =>
  typeof v === "string" ? v.replace(/[^\S\n]+/g, " ").trim() : "";

export function text(v: unknown, min: number, max: number): Res<string> {
  const s = clean(v);
  if (!s) return fail(required);
  if (s.length < min || s.length > max)
    return fail({ key: "useMinToMaxCharacters", vars: { min, max } });
  return ok(s);
}

export function optionalText(v: unknown, max: number): Res<string> {
  const s = clean(v);
  if (s.length > max)
    return fail({ key: "useMinToMaxCharacters", vars: { min: 0, max } });
  return ok(s);
}

export function yearMonth(v: unknown): Res<YearMonth> {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
    ? ok(v)
    : fail(required);
}

export function optionalYearMonth(v: unknown): Res<YearMonth | null> {
  return v === null || v === undefined || v === "" ? ok(null) : yearMonth(v);
}

export function oneOf<T extends string>(
  list: readonly T[],
  v: unknown,
): Res<T> {
  return list.includes(v as T) ? ok(v as T) : fail(required);
}

export function httpUrl(v: unknown, max: number): Res<string> {
  const s = clean(v);
  if (s && (s.length > max || !/^https?:\/\/\S+$/.test(s)))
    return fail({ key: "pleaseEnterAValidUrl" });
  return ok(s);
}

/** Unwraps a result; records the error under `key` and returns undefined on failure. */
export function pick<T>(
  errors: FieldErrors,
  key: string,
  res: Res<T>,
): T | undefined {
  if (res.ok) return res.value;
  errors[key] = res.error;
  return undefined;
}

/**
 * Date rules: nothing in the future (education end may be, as expected
 * graduation) and start <= end. Only fields that passed their own check.
 */
export function checkDates(
  errors: FieldErrors,
  start: YearMonth | undefined,
  end: YearMonth | null | undefined,
  today: YearMonth,
  endMayBeFuture = false,
) {
  const future: FieldError = { key: "dateCannotBeInTheFuture" };
  if (start && start > today) errors.start = future;
  if (end && !endMayBeFuture && end > today) errors.end = future;
  if (start && end && end < start && !errors.end)
    errors.end = { key: "endDateMustBeAfterStartDate" };
}

/** Single-date fields (issueDate, date): not in the future. */
export function checkPast(
  errors: FieldErrors,
  key: string,
  value: YearMonth | undefined,
  today: YearMonth,
) {
  if (value && value > today) errors[key] = { key: "dateCannotBeInTheFuture" };
}
