import { mainIndustry } from "../companies/industry";
import {
  EDUCATION_LEVELS,
  JOB_LANGUAGES,
  JOB_TYPES,
  WORK_TYPES,
  type EducationLevel,
  type JobLanguage,
  type JobType,
  type WorkType,
} from "./types";

export const KEYWORD_MAX = 50;
// 9 fills the 3-column card grid without a lone card on the last row.
export const JOBS_PAGE_SIZE = 9;
export const MAX_JOBS_PAGE_SIZE = 50;
export const SALARY_STEP = 500_000;

export const SORTS = [
  "newest",
  "oldest",
  "highestSalary",
  "highestListedSalary",
] as const;
export type JobsSort = (typeof SORTS)[number];

export type SalaryBounds = {
  salaryMin: number | null;
  salaryMax: number | null;
};

export const SALARY_RANGES = {
  under5: { salaryMin: null, salaryMax: 5_000_000 },
  from5to10: { salaryMin: 5_000_000, salaryMax: 10_000_000 },
  from10to15: { salaryMin: 10_000_000, salaryMax: 15_000_000 },
  from15to20: { salaryMin: 15_000_000, salaryMax: 20_000_000 },
  above20: { salaryMin: 20_000_000, salaryMax: null },
} satisfies Record<string, SalaryBounds>;
export type SalaryRangeId = keyof typeof SALARY_RANGES;
export const SALARY_RANGE_IDS = Object.keys(SALARY_RANGES) as SalaryRangeId[];

export interface JobsFilters extends SalaryBounds {
  keyword: string;
  industry: string;
  province: string;
  city: string;
  education: EducationLevel | "";
  jobTypes: JobType[];
  workType: WorkType | "";
  language: JobLanguage | "";
  salaryRange: SalaryRangeId | "";
  sort: JobsSort;
  page: number;
  size: number;
}

export const DEFAULT_JOBS_FILTERS: JobsFilters = {
  keyword: "",
  industry: "",
  province: "",
  city: "",
  education: "",
  jobTypes: [],
  workType: "",
  language: "",
  salaryRange: "",
  salaryMin: null,
  salaryMax: null,
  sort: "newest",
  page: 1,
  size: JOBS_PAGE_SIZE,
};

const educationAliases = new Map<string, EducationLevel>([
  ["SMA", "highSchool"],
  ["D3", "diploma"],
  ["D4", "appliedBachelorSDegree"],
  ["S1", "bachelorSDegree"],
  ["S2", "masterSDegree"],
]);

export function salaryError({ salaryMin, salaryMax }: SalaryBounds) {
  if (
    [salaryMin, salaryMax].some(
      (value) => value !== null && (!Number.isSafeInteger(value) || value < 0),
    )
  )
    return "salaryValuesMustBeZeroOrMore";
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax)
    return "minimumSalaryCannotBeHigherThanMaximumSalary";
}

/** Resource routes reject errors, while the page can still open a stale URL. */
export function readFilters(params: URLSearchParams): {
  filters: JobsFilters;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const text = (key: string, limit = 150) => {
    const value = (params.get(key) ?? "").trim();
    if (value.length > limit) errors[key] = "TOO_LONG";
    return value.slice(0, limit);
  };
  const option = <T extends string>(
    key: string,
    raw: string,
    choices: readonly T[],
  ): T | "" => {
    if (choices.includes(raw as T)) return raw as T;
    if (raw) errors[key] = "INVALID_OPTION";
    return "";
  };
  const number = (key: string, min: number, max = Number.MAX_SAFE_INTEGER) => {
    const raw = params.get(key)?.trim();
    if (!raw) return null;
    const value = Number(raw);
    if (
      /^\d+$/.test(raw) &&
      Number.isSafeInteger(value) &&
      value >= min &&
      value <= max
    )
      return value;
    errors[key] = "INVALID_NUMBER";
    return null;
  };

  const province = text("province");
  const city = text("city");
  if (city && !province) errors.city = "REQUIRES_PROVINCE";
  const education = text("education");
  const jobTypes = params
    .getAll("jobType")
    .map((raw) => option("jobType", raw.trim(), JOB_TYPES))
    .filter((value) => value !== "");
  let salaryMin = number("salaryMin", 0);
  let salaryMax = number("salaryMax", 0);
  // Explicit bounds keep their existing confirmed-monthly meaning.
  const salaryRange =
    params.has("salaryMin") || params.has("salaryMax")
      ? ""
      : option("salaryRange", text("salaryRange"), SALARY_RANGE_IDS);
  if (salaryError({ salaryMin, salaryMax })) {
    errors.salaryMax = "INVALID_RANGE";
    salaryMin = salaryMax = null;
  }

  return {
    filters: {
      keyword: text("q", KEYWORD_MAX),
      industry: mainIndustry(text("industry")),
      province,
      city: province ? city : "",
      education:
        educationAliases.get(education) ??
        option("education", education, EDUCATION_LEVELS),
      jobTypes: [...new Set(jobTypes)],
      workType: option("workType", text("workType"), WORK_TYPES),
      language: option("language", text("language"), JOB_LANGUAGES),
      salaryRange,
      salaryMin,
      salaryMax,
      sort: option("sort", text("sort"), SORTS) || "newest",
      page: number("page", 1) ?? 1,
      size: number("size", 1, MAX_JOBS_PAGE_SIZE) ?? JOBS_PAGE_SIZE,
    },
    errors,
  };
}

/** Keep unrelated query parameters, including shared-link campaign tags. */
export function writeFilters(
  filters: JobsFilters,
  current = new URLSearchParams(),
): URLSearchParams {
  const params = new URLSearchParams(current);
  const values = {
    q: filters.keyword.trim().slice(0, KEYWORD_MAX),
    industry: filters.industry,
    province: filters.province,
    city: filters.province ? filters.city : "",
    education: filters.education,
    workType: filters.workType,
    language: filters.language,
    salaryRange:
      filters.salaryMin === null && filters.salaryMax === null
        ? filters.salaryRange
        : null,
    salaryMin: filters.salaryMin,
    salaryMax: filters.salaryMax,
    sort: filters.sort !== "newest" ? filters.sort : null,
    page: filters.page > 1 ? filters.page : null,
    size: filters.size !== JOBS_PAGE_SIZE ? filters.size : null,
  };
  for (const [key, value] of Object.entries(values)) {
    params.delete(key);
    if (value !== "" && value !== null) params.set(key, String(value));
  }
  params.delete("jobType");
  filters.jobTypes.forEach((value) => params.append("jobType", value));
  return params;
}
