import { DEGREES, type EducationEntry } from "../types";
import {
  checkDates,
  oneOf,
  optionalYearMonth,
  pick,
  text,
  yearMonth,
  type FieldErrors,
} from "./fields";
import { finish, type EntryValidator } from "./list";

/** GPA 0.00–4.00, optional. */
function gpaOf(v: unknown, errors: FieldErrors): number | null {
  if (v === null || v === undefined || v === "") return null;
  // Number() also turns true, " " and "0x3" into numbers; only take real numerals.
  const n =
    typeof v === "number"
      ? v
      : typeof v === "string" && /^\d+(\.\d+)?$/.test(v.trim())
        ? Number(v)
        : NaN;
  if (Number.isFinite(n) && n >= 0 && n <= 4) return n;
  errors.gpa = { key: "useAGpaFrom0To4" };
  return null;
}

export const educationEntry: EntryValidator<EducationEntry> = (raw, today) => {
  const e: FieldErrors = {};
  const institution = pick(e, "institution", text(raw.institution, 2, 100));
  const degree = pick(e, "degree", oneOf(DEGREES, raw.degree));
  const major = pick(e, "major", text(raw.major, 2, 100));
  const start = pick(e, "start", yearMonth(raw.start));
  const end = pick(e, "end", optionalYearMonth(raw.end));
  const gpa = gpaOf(raw.gpa, e);
  // Education may end in the future (expected graduation).
  checkDates(e, start, end, today, true);
  return finish(e, { institution, degree, major, start, end, gpa });
};
