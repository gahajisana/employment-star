// The shared engine for list sections: shape, max entries, "none", uniqueness.
import type { FieldError } from "../../profile/job-intention";
import type { ListSection, YearMonth } from "../types";
import type { FieldErrors } from "./fields";

export type SectionErrors = {
  form?: FieldError;
  entries?: Record<number, FieldErrors>;
  fields?: FieldErrors;
};

export type EntryResult<T> =
  { ok: true; value: T } | { ok: false; errors: FieldErrors };

export type EntryValidator<T> = (
  raw: Record<string, unknown>,
  today: YearMonth,
) => EntryResult<T>;

/** Ends an entry validator: errors if any, otherwise the (now fully set) value. */
export function finish<T>(errors: FieldErrors, value: unknown): EntryResult<T> {
  return Object.keys(errors).length
    ? { ok: false, errors }
    : { ok: true, value: value as T };
}

export function validateList<T>(
  input: unknown,
  opts: {
    max: number;
    noneAllowed: boolean;
    entry: EntryValidator<T>;
    /** Field whose value must be unique (case-insensitive) across entries. */
    uniqueKey?: string;
    today: YearMonth;
  },
): { ok: true; value: ListSection<T> } | { ok: false; errors: SectionErrors } {
  const raw = input as { entries?: unknown; none?: unknown } | null;
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.entries))
    return { ok: false, errors: { form: { key: "somethingWentWrong" } } };

  const none = raw.none === true;
  if (raw.entries.length > opts.max)
    return {
      ok: false,
      errors: { form: { key: "maximumMaxEntries", vars: { max: opts.max } } },
    };
  if (none && (!opts.noneAllowed || raw.entries.length))
    return {
      ok: false,
      errors: { form: { key: "chooseIDonTHaveAnyYetOrAddEntriesNotBoth" } },
    };

  const entries: T[] = [];
  const entryErrors: Record<number, FieldErrors> = {};
  const seen = new Set<string>();
  raw.entries.forEach((item, i) => {
    const r = opts.entry(
      item && typeof item === "object" ? (item as Record<string, unknown>) : {},
      opts.today,
    );
    if (!r.ok) {
      entryErrors[i] = r.errors;
      return;
    }
    if (opts.uniqueKey) {
      const k = String(
        (r.value as Record<string, unknown>)[opts.uniqueKey],
      ).toLowerCase();
      if (seen.has(k)) {
        entryErrors[i] = {
          [opts.uniqueKey]: { key: "thisEntryAlreadyExists" },
        };
        return;
      }
      seen.add(k);
    }
    entries.push(r.value);
  });

  if (Object.keys(entryErrors).length)
    return { ok: false, errors: { entries: entryErrors } };
  return { ok: true, value: { entries, none } };
}
