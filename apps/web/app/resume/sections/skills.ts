import { SKILL_LEVELS, type SkillEntry } from "../types";
import { oneOf, pick, text, type FieldErrors } from "./fields";
import { finish, type EntryValidator } from "./list";

export const skillEntry: EntryValidator<SkillEntry> = (raw) => {
  const e: FieldErrors = {};
  const name = pick(e, "name", text(raw.name, 1, 40));
  const level = pick(e, "level", oneOf(SKILL_LEVELS, raw.level));
  return finish(e, { name, level });
};
