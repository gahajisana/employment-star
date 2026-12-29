// CV content: section ids, limits, enums and the stored JSON shape.
export * from "@employment-star/db/resume";

export const OBJECT_SECTION_IDS = [
  "basicInformation",
  "selfEvaluation",
  "careerPlan",
] as const;
export const LIST_SECTION_IDS = [
  "education",
  "workHistory",
  "internshipExperience",
  "projectExperience",
  "professionalSkills",
  "languageProficiency",
  "certificates",
  "honoursAndAwards",
] as const;

/** Spec order (the order the CV page shows them). */
export const SECTION_IDS = [
  "basicInformation",
  "education",
  "workHistory",
  "internshipExperience",
  "projectExperience",
  "professionalSkills",
  "languageProficiency",
  "certificates",
  "selfEvaluation",
  "honoursAndAwards",
  "careerPlan",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];
export type ListSectionId = (typeof LIST_SECTION_IDS)[number];

/** List sections where "I don't have any yet" is a valid answer. */
export const NONE_ALLOWED: readonly ListSectionId[] = [
  "workHistory",
  "internshipExperience",
  "projectExperience",
  "honoursAndAwards",
];

export const MAX_ENTRIES: Record<ListSectionId, number> = {
  education: 5,
  workHistory: 10,
  internshipExperience: 10,
  projectExperience: 10,
  professionalSkills: 20,
  languageProficiency: 10,
  certificates: 10,
  honoursAndAwards: 10,
};

export const isListSection = (s: string): s is ListSectionId =>
  (LIST_SECTION_IDS as readonly string[]).includes(s);
