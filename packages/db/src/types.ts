// Shared domain enums stored in D1. Kept free of app-only dependencies so both
// the seeker and employer apps can import them.

export const JOB_TYPES = [
  "fullTime",
  "partTime",
  "internship",
  "contract",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const WORK_TYPES = ["onSite", "hybrid", "remote", "offSite"] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const EDUCATION_LEVELS = [
  "highSchool",
  "vocationalHighSchool",
  "generalDiploma",
  "diploma",
  "appliedBachelorSDegree",
  "bachelorSDegree",
  "masterSDegree",
  "doctorate",
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const JOB_LANGUAGES = ["id", "en"] as const;
export type JobLanguage = (typeof JOB_LANGUAGES)[number];

export const LANGUAGE_LEVELS = [
  "basic",
  "conversational",
  "businessProficiency",
  "fluent",
  "native",
] as const;
export type LanguageLevel = (typeof LANGUAGE_LEVELS)[number];
export type LanguageRequirement = {
  language: JobLanguage;
  level: LanguageLevel | null;
};

export const SALARY_PERIODS = ["month", "year", "hour"] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

export const JOB_STATUSES = ["open", "closed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Where a job row came from: the seeded catalog workbook or an employer. */
export const JOB_ORIGINS = ["seed", "employer"] as const;
export type JobOrigin = (typeof JOB_ORIGINS)[number];

/** Spec statuses, in lifecycle order. ID copy: Terkirim / Menunggu / Diundang wawancara / Tidak sesuai. */
export const APPLICATION_STATUSES = [
  "delivered",
  "pending",
  "interview_invited",
  "not_suitable",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const MESSAGE_TYPES = [
  "application_progress",
  "interview",
  "system",
] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];
