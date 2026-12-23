import { LANGUAGE_LEVELS, type LanguageEntry } from "../types";
import { oneOf, pick, text, type FieldErrors } from "./fields";
import { finish, type EntryValidator } from "./list";

export const languageEntry: EntryValidator<LanguageEntry> = (raw) => {
  const e: FieldErrors = {};
  const language = pick(e, "language", text(raw.language, 2, 40));
  const level = pick(e, "level", oneOf(LANGUAGE_LEVELS, raw.level));
  return finish(e, { language, level });
};
