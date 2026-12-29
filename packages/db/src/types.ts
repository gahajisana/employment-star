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

/** Orders degrees of jobs and CVs; equal numbers are equivalent levels. */
export const EDUCATION_RANK: Record<EducationLevel, number> = {
  highSchool: 1,
  vocationalHighSchool: 1,
  generalDiploma: 2,
  diploma: 2,
  appliedBachelorSDegree: 3,
  bachelorSDegree: 3,
  masterSDegree: 4,
  doctorate: 5,
};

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

/** `experienceMaxYears` of a job that asks for "5+ years". */
export const OPEN_ENDED_YEARS = 99;

export const SALARY_PERIODS = ["month", "year", "hour"] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

/** Drafts are visible only to the employer who wrote them. */
export const JOB_STATUSES = ["draft", "open", "closed"] as const;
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

/** Dictionary keys, so each app shows them in the reader's language. */
export const INTERVIEW_FORMATS = ["online", "onSite"] as const;
export type InterviewFormat = (typeof INTERVIEW_FORMATS)[number];

export const INTERVIEW_STATES = [
  "scheduled",
  "confirmed",
  "rescheduled",
  "completed",
  "cancelled",
] as const;
export type InterviewState = (typeof INTERVIEW_STATES)[number];

export const INTERVIEW_RESULTS = [
  "pending",
  "passed",
  "failed",
  "no_show",
] as const;
export type InterviewResult = (typeof INTERVIEW_RESULTS)[number];

/** Indonesia's three time zones, as UTC offsets. */
export const TIME_ZONES = { WIB: 7, WITA: 8, WIT: 9 } as const;
export type TimeZone = keyof typeof TIME_ZONES;

export const MESSAGE_TYPES = [
  "application_progress",
  "interview",
  "system",
] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export type InterviewPayload = {
  time?: string;
  format?: string;
  state?: string;
  details?: string;
  link?: string;
};
