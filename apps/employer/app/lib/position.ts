import {
  descriptionText,
  sanitizeDescription,
} from "@employment-star/db/description";
import { isCityOf } from "@employment-star/db/regions";
import {
  JOB_TYPES,
  OPEN_ENDED_YEARS,
  SALARY_PERIODS,
  WORK_TYPES,
  type EducationLevel,
  type JobType,
  type SalaryPeriod,
  type WorkType,
} from "@employment-star/db/types";

import type { MessageKey } from "./i18n";
import { wallClock } from "./interview";

export const TITLE_MAX = 100;
export const COMPANY_MAX = 120;
export const WORK_ADDRESS_MAX = 200;
export const SKILL_MAX = 40;
export const POSITION_SKILLS_MAX = 10;
export const DESCRIPTION_MAX = 5000;
const SALARY_LIMIT = 1_000_000_000_000;

export const EDUCATION_OPTIONS = [
  "highSchool",
  "diploma",
  "appliedBachelorSDegree",
  "bachelorSDegree",
  "masterSDegree",
] as const satisfies readonly EducationLevel[];

/** Minimum and maximum years of each choice. */
export const EXPERIENCE = {
  "0": [0, 0],
  "1-2": [1, 2],
  "3-5": [3, 5],
  "5+": [5, OPEN_ENDED_YEARS],
} as const;
export type ExperienceKey = keyof typeof EXPERIENCE;

/** What the form edits; both the browser and the server read it this way. */
export type Position = {
  title: string;
  companyName: string;
  jobType: JobType;
  workType: WorkType;
  province: string;
  city: string;
  workAddress: string;
  negotiable: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: SalaryPeriod;
  education: EducationLevel | "";
  experience: ExperienceKey;
  skills: string[];
  description: string;
  deadline: string;
};

export const EMPTY_POSITION: Position = {
  title: "",
  companyName: "",
  jobType: "fullTime",
  workType: "onSite",
  province: "",
  city: "",
  workAddress: "",
  negotiable: false,
  salaryMin: null,
  salaryMax: null,
  salaryPeriod: "month",
  education: "",
  experience: "0",
  skills: [],
  description: "",
  deadline: "",
};

const pick = <T extends string>(
  options: readonly T[],
  value: string,
  fallback: T,
): T => options.find((option) => option === value) ?? fallback;

export function readPosition(form: FormData): Position {
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const amount = (name: string) =>
    Number(read(name).replace(/\D/g, "")) || null;
  const skills = new Map(
    form
      .getAll("skill")
      .map((skill) => String(skill).trim().replace(/\s+/g, " "))
      .filter(Boolean)
      .map((skill) => [skill.toLowerCase(), skill]),
  );
  const negotiable = form.has("negotiable");
  return {
    title: read("title"),
    companyName: read("companyName"),
    jobType: pick(JOB_TYPES, read("jobType"), "fullTime"),
    workType: pick(WORK_TYPES, read("workType"), "onSite"),
    province: read("province"),
    city: read("city"),
    workAddress: read("workAddress"),
    negotiable,
    salaryMin: negotiable ? null : amount("salaryMin"),
    salaryMax: negotiable ? null : amount("salaryMax"),
    salaryPeriod: pick(SALARY_PERIODS, read("salaryPeriod"), "month"),
    education: pick(["", ...EDUCATION_OPTIONS], read("education"), ""),
    experience: pick(
      Object.keys(EXPERIENCE) as ExperienceKey[],
      read("experience"),
      "0",
    ),
    skills: [...skills.values()],
    description: sanitizeDescription(read("description")),
    deadline: read("deadline"),
  };
}

export type PositionErrors = Partial<Record<keyof Position, MessageKey>>;

/** Today in Jakarta, as YYYY-MM-DD. */
export const today = (now = new Date()) =>
  wallClock(now, "WIB").toISOString().slice(0, 10);

/** A draft needs a title and may leave the rest empty, but not wrong. */
export function checkPosition(
  position: Position,
  options: { publish: boolean; needsCompany?: boolean; day?: string },
): PositionErrors {
  const { publish, needsCompany = false, day = today() } = options;
  const errors: PositionErrors = {};
  const { title, companyName, province, city, salaryMin, salaryMax } = position;

  if (title.length < 2 || title.length > TITLE_MAX || /<[^>]*>/.test(title))
    errors.title = "errorTitle";
  if (
    needsCompany &&
    (companyName.length < 2 || companyName.length > COMPANY_MAX)
  )
    errors.companyName = "errorCompany";
  // A new company needs a city as well, so its first draft does too.
  if (publish || needsCompany || city) {
    if (!isCityOf(province, city)) errors.city = "errorCity";
  }
  if (
    position.workAddress.length > WORK_ADDRESS_MAX ||
    (publish && position.workType !== "remote" && !position.workAddress)
  )
    errors.workAddress = "errorWorkAddress";
  if (
    (publish &&
      !position.negotiable &&
      (salaryMin === null || salaryMax === null)) ||
    (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) ||
    Math.max(salaryMin ?? 0, salaryMax ?? 0) > SALARY_LIMIT
  )
    errors.salaryMin = "errorSalary";
  if (
    position.skills.length > POSITION_SKILLS_MAX ||
    position.skills.some(
      (skill) => skill.length < 2 || skill.length > SKILL_MAX,
    ) ||
    (publish && position.skills.length === 0)
  )
    errors.skills = "errorSkills";
  const length = descriptionText(position.description).length;
  if (length > DESCRIPTION_MAX || (publish && length < 20))
    errors.description = "errorDescription";
  if (
    position.deadline &&
    (Number.isNaN(Date.parse(position.deadline)) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(position.deadline) ||
      (publish && position.deadline < day))
  )
    errors.deadline = "errorDeadline";
  return errors;
}

export const isValid = (errors: PositionErrors) =>
  Object.keys(errors).length === 0;
