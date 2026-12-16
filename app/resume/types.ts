// CV content: section ids, limits, enums and the stored JSON shape.
import type { MessageKey } from "../i18n";
import type { BasicInfo } from "../profile/basic-info";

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

/** Values are glossary keys, so the label is always `t(value)`. */
export const DEGREES = [
  "highSchool",
  "diploma",
  "appliedBachelorSDegree",
  "bachelorSDegree",
  "masterSDegree",
  "doctorate",
] as const satisfies readonly MessageKey[];
export const SKILL_LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
] as const satisfies readonly MessageKey[];
export const LANGUAGE_LEVELS = [
  "basic",
  "conversational",
  "fluent",
  "native",
] as const satisfies readonly MessageKey[];

/** "YYYY-MM" */
export type YearMonth = string;

export type EducationEntry = {
  institution: string;
  degree: (typeof DEGREES)[number];
  major: string;
  start: YearMonth;
  /** null = still studying */
  end: YearMonth | null;
  gpa: number | null;
};
export type ExperienceEntry = {
  company: string;
  position: string;
  start: YearMonth;
  /** null = current */
  end: YearMonth | null;
  description: string;
};
export type ProjectEntry = {
  name: string;
  role: string;
  start: YearMonth;
  end: YearMonth | null;
  description: string;
  link: string;
};
export type SkillEntry = {
  name: string;
  level: (typeof SKILL_LEVELS)[number];
};
export type LanguageEntry = {
  language: string;
  level: (typeof LANGUAGE_LEVELS)[number];
};
export type CertificateEntry = {
  name: string;
  issuer: string;
  issueDate: YearMonth;
  /** Missing in entries saved before this field existed. */
  expiryDate?: YearMonth | null;
};
export type HonourEntry = { title: string; issuer: string; date: YearMonth };

export type ListSection<T> = { entries: T[]; none: boolean };

export type ResumeContent = {
  basicInformation: BasicInfo | null;
  education: ListSection<EducationEntry>;
  workHistory: ListSection<ExperienceEntry>;
  internshipExperience: ListSection<ExperienceEntry>;
  projectExperience: ListSection<ProjectEntry>;
  professionalSkills: ListSection<SkillEntry>;
  languageProficiency: ListSection<LanguageEntry>;
  certificates: ListSection<CertificateEntry>;
  selfEvaluation: { text: string } | null;
  honoursAndAwards: ListSection<HonourEntry>;
  careerPlan: { targetRole: string; text: string } | null;
};

const emptyList = () => ({ entries: [], none: false });

export const EMPTY_RESUME: ResumeContent = {
  basicInformation: null,
  education: emptyList(),
  workHistory: emptyList(),
  internshipExperience: emptyList(),
  projectExperience: emptyList(),
  professionalSkills: emptyList(),
  languageProficiency: emptyList(),
  certificates: emptyList(),
  selfEvaluation: null,
  honoursAndAwards: emptyList(),
  careerPlan: null,
};

export const isListSection = (s: string): s is ListSectionId =>
  (LIST_SECTION_IDS as readonly string[]).includes(s);
