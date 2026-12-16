import type { CertificateEntry } from "../types";
import {
  checkPast,
  optionalYearMonth,
  pick,
  text,
  yearMonth,
  type FieldErrors,
} from "./fields";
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
  const expiryDate = pick(e, "expiryDate", optionalYearMonth(raw.expiryDate));
  if (issueDate && expiryDate && expiryDate < issueDate)
    e.expiryDate = { key: "validUntilMustBeAfterIssueDate" };
  return finish(e, { name, issuer, issueDate, expiryDate });
};
