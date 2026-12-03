import type { CertificateEntry } from "../types";
import { checkPast, pick, text, yearMonth, type FieldErrors } from "./fields";
import { finish, type EntryValidator } from "./list";

export const certificateEntry: EntryValidator<CertificateEntry> = (
  raw,
  today,
) => {
  const e: FieldErrors = {};
  const name = pick(e, "name", text(raw.name, 2, 100));
  const issuer = pick(e, "issuer", text(raw.issuer, 2, 100));
  const issueDate = pick(e, "issueDate", yearMonth(raw.issueDate));
  checkPast(e, "issueDate", issueDate, today);
  return finish(e, { name, issuer, issueDate });
};
