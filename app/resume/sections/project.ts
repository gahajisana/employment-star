import type { ProjectEntry } from "../types";
import {
  checkDates,
  httpUrl,
  optionalText,
  optionalYearMonth,
  pick,
  text,
  yearMonth,
  type FieldErrors,
} from "./fields";
import { finish, type EntryValidator } from "./list";

export const projectEntry: EntryValidator<ProjectEntry> = (raw, today) => {
  const e: FieldErrors = {};
  const name = pick(e, "name", text(raw.name, 2, 100));
  const role = pick(e, "role", text(raw.role, 2, 60));
  const start = pick(e, "start", yearMonth(raw.start));
  const end = pick(e, "end", optionalYearMonth(raw.end));
  const description = pick(
    e,
    "description",
    optionalText(raw.description, 1000),
  );
  const link = pick(e, "link", httpUrl(raw.link, 200));
  checkDates(e, start, end, today);
  return finish(e, { name, role, start, end, description, link });
};
