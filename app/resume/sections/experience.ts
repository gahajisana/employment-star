// Work history and internship share one entry shape.
import type { ExperienceEntry } from "../types";
import {
  checkDates,
  optionalText,
  optionalYearMonth,
  pick,
  text,
  yearMonth,
  type FieldErrors,
} from "./fields";
import { finish, type EntryValidator } from "./list";

export const experienceEntry: EntryValidator<ExperienceEntry> = (
  raw,
  today,
) => {
  const e: FieldErrors = {};
  const company = pick(e, "company", text(raw.company, 2, 100));
  const position = pick(e, "position", text(raw.position, 2, 60));
  const start = pick(e, "start", yearMonth(raw.start));
  const end = pick(e, "end", optionalYearMonth(raw.end));
  const description = pick(
    e,
    "description",
    optionalText(raw.description, 1000),
  );
  checkDates(e, start, end, today);
  return finish(e, { company, position, start, end, description });
};
