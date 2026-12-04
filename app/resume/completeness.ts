// CV completeness (0-100) and the apply gate (F18). Pure: no I/O.
import {
  validateJobIntention,
  type JobIntention,
} from "../profile/job-intention";
import { validateSection } from "./sections";
import {
  NONE_ALLOWED,
  SECTION_IDS,
  type ListSectionId,
  type ResumeContent,
  type SectionId,
} from "./types";

/** Existing product rule: applying needs at least this much. */
export const APPLY_THRESHOLD = 70;

export type CompletenessPart = SectionId | "jobIntention";

// Our assumption, to confirm with the Houpu PM. Total 100.
export const WEIGHTS: Record<CompletenessPart, number> = {
  basicInformation: 15,
  education: 15,
  jobIntention: 10,
  professionalSkills: 10,
  workHistory: 10,
  languageProficiency: 8,
  selfEvaluation: 8,
  internshipExperience: 6,
  projectExperience: 6,
  certificates: 6,
  honoursAndAwards: 3,
  careerPlan: 3,
};

// Tie-break order for `missing`: spec order, jobIntention after education.
const PARTS: CompletenessPart[] = [
  "basicInformation",
  "education",
  "jobIntention",
  ...SECTION_IDS.filter((s) => s !== "basicInformation" && s !== "education"),
];

// Stored content was already date-checked when saved; "9999-12" turns the
// future-date check off so a valid entry never stops counting later.
const NEVER_FUTURE = "9999-12";

export function isPartFilled(
  content: ResumeContent,
  jobIntention: JobIntention | null,
  part: CompletenessPart,
): boolean {
  if (part === "jobIntention")
    return jobIntention !== null && validateJobIntention(jobIntention).ok;
  const stored = content[part];
  if (stored === null) return false;
  if (!validateSection(part, stored, NEVER_FUTURE).ok) return false;
  if (!("entries" in stored)) return true;
  return (
    stored.entries.length > 0 ||
    (stored.none && NONE_ALLOWED.includes(part as ListSectionId))
  );
}

export function completeness(
  content: ResumeContent,
  jobIntention: JobIntention | null,
): { percent: number; missing: CompletenessPart[] } {
  let percent = 0;
  const missing: CompletenessPart[] = [];
  for (const part of PARTS) {
    if (isPartFilled(content, jobIntention, part)) percent += WEIGHTS[part];
    else missing.push(part);
  }
  missing.sort((a, b) => WEIGHTS[b] - WEIGHTS[a]); // stable: ties keep PARTS order
  return { percent, missing };
}

export const canApply = (percent: number) => percent >= APPLY_THRESHOLD;
