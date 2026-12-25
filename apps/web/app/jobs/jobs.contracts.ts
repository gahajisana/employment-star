import { type } from "arktype";

import { API_ERROR_CODES } from "../lib/http/api-result";
import {
  EDUCATION_LEVELS,
  JOB_LANGUAGES,
  JOB_STATUSES,
  JOB_TYPES,
  LANGUAGE_LEVELS,
  SALARY_PERIODS,
  WORK_TYPES,
} from "./types";

const money = type("number.integer > 0").or("null");
const date = type(/^\d{4}-\d{2}-\d{2}$/).or("null");
const company = type({
  id: "string",
  name: "string",
  industry: "string | null",
  size: "string | null",
  logoUrl: "string | null",
});
export const jobSummary = type({
  id: "string",
  title: "string",
  titleEn: "string | null",
  company,
  province: "string",
  city: "string",
  jobType: type.enumerated(...JOB_TYPES),
  workType: type.enumerated(...WORK_TYPES),
  educationLevels: type.enumerated(...EDUCATION_LEVELS).array(),
  languageRequirements: type({
    language: type.enumerated(...JOB_LANGUAGES),
    level: type.enumerated(...LANGUAGE_LEVELS).or("null"),
  }).array(),
  salaryMin: money,
  salaryMax: money,
  salaryPeriod: type.enumerated(...SALARY_PERIODS).or("null"),
  postedAt: date,
  status: type.enumerated(...JOB_STATUSES).or("null"),
});

const jobDetail = type({
  job: jobSummary,
  responsibilities: "string",
  responsibilitiesEn: "string | null",
  requirements: "string",
  requirementsEn: "string | null",
  description: "string | null",
  experience: type({
    minYears: "number.integer >= 0",
    maxYears: "number.integer >= 0",
  }).or("null"),
  workAddress: "string | null",
  headcount: type("number.integer >= 0").or("null"),
  companyDescription: "string | null",
  companyDescriptionEn: "string | null",
  similarJobs: jobSummary.array().atMostLength(6),
});

const listing = type({
  items: jobSummary.array(),
  total: "number.integer >= 0",
  page: "number.integer >= 1",
  size: "number.integer >= 1",
  hasMore: "boolean",
  facets: {
    industries: "string[]",
    regions: type({ province: "string", cities: "string[]" }).array(),
    hasMonthlySalary: "boolean",
  },
});

export type JobSummary = typeof jobSummary.infer;
export type JobDetail = typeof jobDetail.infer;
export type JobListing = typeof listing.infer;

const methodNotAllowed = type({
  ok: "false",
  status: "405",
  code: type.unit(API_ERROR_CODES.METHOD_NOT_ALLOWED),
});

export const jobsContracts = {
  list: {
    responses: {
      200: listing.merge({ ok: "true" }),
      400: type({
        ok: "false",
        status: "400",
        code: type.unit(API_ERROR_CODES.VALIDATION_FAILED),
        errors: "Record<string, string>",
      }),
      405: methodNotAllowed,
    },
  },
  detail: {
    responses: {
      200: type({ ok: "true", detail: jobDetail }),
      404: type({
        ok: "false",
        status: "404",
        code: type.unit(API_ERROR_CODES.NOT_FOUND),
      }),
      405: methodNotAllowed,
    },
  },
};
