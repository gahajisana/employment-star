import { REGIONS, isCityOf } from "../data/regions";
import {
  DEMO_EMPLOYERS,
  JOB_TYPES,
  type DemoJob,
  type JobType,
} from "../home/demo";
import { formatPosted, formatSalary, KEYWORD_MAX } from "../home/search";
import type { Lang } from "../i18n";

export { formatPosted, formatSalary, KEYWORD_MAX };

export const JOBS_PAGE_SIZE = 8;

// Single-select salary buckets for the mockup's "Salary Range" dropdown.
export const SALARY_RANGES = [
  "under5",
  "from5to10",
  "from10to15",
  "from15to20",
  "above20",
] as const;
export type SalaryRangeId = (typeof SALARY_RANGES)[number];

const SALARY_BOUNDS: Record<
  SalaryRangeId,
  { min: number | null; max: number | null }
> = {
  under5: { min: null, max: 5_000_000 },
  from5to10: { min: 5_000_000, max: 10_000_000 },
  from10to15: { min: 10_000_000, max: 15_000_000 },
  from15to20: { min: 15_000_000, max: 20_000_000 },
  above20: { min: 20_000_000, max: null },
};

export const SORTS = ["newest", "oldest", "highestSalary"] as const;
export type JobsSort = (typeof SORTS)[number];

export interface JobsFilters {
  keyword: string;
  industry: string;
  province: string;
  city: string;
  jobType: JobType | "";
  language: Lang | "";
  salaryRange: SalaryRangeId | "";
  sort: JobsSort;
  page: number;
}

export const DEFAULT_JOBS_FILTERS: JobsFilters = {
  keyword: "",
  industry: "",
  province: "",
  city: "",
  jobType: "",
  language: "",
  salaryRange: "",
  sort: "newest",
  page: 1,
};

function option<T extends string>(
  value: string | null,
  choices: readonly T[],
): T | "" {
  return choices.includes(value as T) ? (value as T) : "";
}

/** Industries in the same order as the demo employers, deduplicated. */
export function listIndustries(): string[] {
  return [...new Set(DEMO_EMPLOYERS.map((employer) => employer.industry))];
}

function page(value: string | null): number {
  if (value === null || !/^\d+$/.test(value)) return 1;
  const number = Number(value);
  return Number.isSafeInteger(number) ? Math.max(1, number) : 1;
}

/** Invalid/stale URL values fall back to the unfiltered defaults. */
export function readFilters(params: URLSearchParams): JobsFilters {
  const rawProvince = params.get("province") ?? "";
  const province = Object.hasOwn(REGIONS, rawProvince) ? rawProvince : "";
  const rawCity = params.get("city") ?? "";
  const city = province && isCityOf(province, rawCity) ? rawCity : "";

  return {
    keyword: (params.get("q") ?? "").trim().slice(0, KEYWORD_MAX),
    industry: listIndustries().includes(params.get("industry") ?? "")
      ? params.get("industry")!
      : "",
    province,
    city,
    jobType: option(params.get("jobType"), JOB_TYPES),
    language: option(params.get("language"), ["en", "id"] as const),
    salaryRange: option(params.get("salaryRange"), SALARY_RANGES),
    sort: option(params.get("sort"), SORTS) || "newest",
    page: page(params.get("page")),
  };
}

const FILTER_PARAMS = [
  "q",
  "industry",
  "province",
  "city",
  "jobType",
  "language",
  "salaryRange",
  "sort",
  "page",
] as const;

/** Keep unrelated query parameters, including shared-link campaign tags. */
export function writeFilters(
  filters: JobsFilters,
  current = new URLSearchParams(),
): URLSearchParams {
  const params = new URLSearchParams(current);
  FILTER_PARAMS.forEach((key) => params.delete(key));
  const put = (key: string, value: string | number) => {
    if (value !== "") params.set(key, String(value));
  };

  put("q", filters.keyword.trim().slice(0, KEYWORD_MAX));
  put("industry", filters.industry);
  put("province", filters.province);
  put("city", filters.city);
  put("jobType", filters.jobType);
  put("language", filters.language);
  put("salaryRange", filters.salaryRange);
  if (filters.sort !== "newest") put("sort", filters.sort);
  if (filters.page > 1) put("page", filters.page);
  return params;
}

const industryOf = (job: DemoJob) =>
  DEMO_EMPLOYERS.find((employer) => employer.id === job.employerId)?.industry ??
  "";

export function browseJobs(
  jobs: readonly DemoJob[],
  filters: JobsFilters,
): DemoJob[] {
  const keyword = filters.keyword.toLowerCase();
  const bounds = filters.salaryRange
    ? SALARY_BOUNDS[filters.salaryRange]
    : null;

  return jobs
    .filter((job) => {
      const searchable = [job.title, job.companyName, ...job.skills]
        .join(" ")
        .toLowerCase();
      if (keyword && !searchable.includes(keyword)) return false;
      if (filters.industry && industryOf(job) !== filters.industry)
        return false;
      if (filters.province && job.province !== filters.province) return false;
      if (filters.city && job.city !== filters.city) return false;
      if (filters.jobType && job.jobType !== filters.jobType) return false;
      if (filters.language && !job.languages.includes(filters.language))
        return false;

      if (bounds) {
        const min = job.salaryMin ?? job.salaryMax;
        const max = job.salaryMax ?? job.salaryMin;
        // Undisclosed salaries cannot be assumed to match a numeric range.
        if (min === null || max === null) return false;
        if (bounds.min !== null && max < bounds.min) return false;
        if (bounds.max !== null && min > bounds.max) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === "highestSalary") {
        const difference =
          (b.salaryMax ?? b.salaryMin ?? -1) -
          (a.salaryMax ?? a.salaryMin ?? -1);
        if (difference) return difference;
      }
      const posted =
        filters.sort === "oldest"
          ? b.postedDaysAgo - a.postedDaysAgo
          : a.postedDaysAgo - b.postedDaysAgo;
      return posted || a.id.localeCompare(b.id);
    });
}
