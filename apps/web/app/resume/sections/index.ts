// One entry point per section id, same contract as validateBasicInfo:
// { ok: true, value } or { ok: false, errors }.
import { validateBasicInfo } from "../../profile/basic-info";
import type { FieldError } from "../../profile/job-intention";
import {
  MAX_ENTRIES,
  NONE_ALLOWED,
  SECTION_IDS,
  type ListSectionId,
  type ResumeContent,
  type SectionId,
  type YearMonth,
} from "../types";
import { certificateEntry } from "./certificates";
import { educationEntry } from "./education";
import { experienceEntry } from "./experience";
import { honourEntry } from "./honours";
import { languageEntry } from "./languages";
import { validateList, type EntryValidator, type SectionErrors } from "./list";
import { projectEntry } from "./project";
import { skillEntry } from "./skills";
import { validateCareerPlan, validateSelfEvaluation } from "./text-sections";

export type { SectionErrors };

const LIST_ENTRY: Record<ListSectionId, EntryValidator<unknown>> = {
  education: educationEntry,
  workHistory: experienceEntry,
  internshipExperience: experienceEntry,
  projectExperience: projectEntry,
  professionalSkills: skillEntry,
  languageProficiency: languageEntry,
  certificates: certificateEntry,
  honoursAndAwards: honourEntry,
};

/** Skills and languages must not repeat; the field that has to be unique. */
const UNIQUE_KEY: Partial<Record<ListSectionId, string>> = {
  professionalSkills: "name",
  languageProficiency: "language",
};

export const isSectionId = (value: string): value is SectionId =>
  (SECTION_IDS as readonly string[]).includes(value);

// Month in WIT (UTC+9), Indonesia's latest zone: UTC lags WIB by 7 hours, so on
// the 1st this month was rejected as "in the future".
export const currentYearMonth = () =>
  new Date()
    .toLocaleDateString("en-CA", { timeZone: "Asia/Jayapura" })
    .slice(0, 7);

export function validateSection(
  section: SectionId,
  input: unknown,
  today: YearMonth = currentYearMonth(),
):
  | { ok: true; value: ResumeContent[SectionId] }
  | { ok: false; errors: SectionErrors } {
  switch (section) {
    case "basicInformation": {
      const r = validateBasicInfo(input);
      return r.ok
        ? r
        : {
            ok: false,
            errors: { fields: r.errors as Record<string, FieldError> },
          };
    }
    case "selfEvaluation":
      return validateSelfEvaluation(input);
    case "careerPlan":
      return validateCareerPlan(input);
    default:
      return validateList(input, {
        max: MAX_ENTRIES[section],
        noneAllowed: NONE_ALLOWED.includes(section),
        entry: LIST_ENTRY[section],
        uniqueKey: UNIQUE_KEY[section],
        today,
      }) as ReturnType<typeof validateSection>;
  }
}
