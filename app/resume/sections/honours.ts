import type { HonourEntry } from "../types";
import { checkPast, pick, text, yearMonth, type FieldErrors } from "./fields";
import { finish, type EntryValidator } from "./list";

export const honourEntry: EntryValidator<HonourEntry> = (raw, today) => {
  const e: FieldErrors = {};
  const title = pick(e, "title", text(raw.title, 2, 100));
  const issuer = pick(e, "issuer", text(raw.issuer, 2, 100));
  const date = pick(e, "date", yearMonth(raw.date));
  checkPast(e, "date", date, today);
  return finish(e, { title, issuer, date });
};
