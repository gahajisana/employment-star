import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";

import { inIndustry, listableJob } from "../companies/catalog.server";
import { mainIndustry } from "../companies/industry";
import { bareCity } from "../data/regions";
import type { AppDb } from "@employment-star/db";
import { sanitizeDescription } from "@employment-star/db/description";
import { publicJobStatus } from "@employment-star/db/job-status";
import { companies, jobs, savedJobs } from "@employment-star/db/schema";
import { extractSkills } from "../matching/skills";
import { SALARY_RANGES, type JobsFilters } from "./browse";
import type { JobDetail, JobListing, JobSummary } from "./jobs.contracts";
import { companyLogoUrl } from "./logos";

// Explicit projections keep the source URL, collector, and collection date private.
const summaryFields = {
  id: jobs.id,
  title: jobs.titleId,
  titleEn: jobs.titleEn,
  company: {
    id: companies.id,
    name: companies.name,
    industry: companies.industry,
    size: companies.size,
    logoKey: companies.logoKey,
  },
  province: jobs.province,
  city: jobs.city,
  jobType: jobs.jobType,
  workType: jobs.workType,
  educationLevels: jobs.educationLevels,
  languageRequirements: jobs.languageRequirements,
  salaryMin: jobs.salaryMin,
  salaryMax: jobs.salaryMax,
  salaryPeriod: jobs.salaryPeriod,
  postedAt: jobs.postedAt,
  status: publicJobStatus,
};

/** Closed jobs stay readable; an employer's draft must never leave the employer app. */
const publicJob = or(isNull(jobs.status), ne(jobs.status, "draft"));

const selectSummaries = (db: AppDb) =>
  db
    .select(summaryFields)
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id));
type SummaryRow = Awaited<ReturnType<typeof selectSummaries>>[number];

function summarize({
  company: { logoKey, ...company },
  ...job
}: SummaryRow): JobSummary {
  return { ...job, company: { ...company, logoUrl: companyLogoUrl(logoKey) } };
}

const hasSalary = or(isNotNull(jobs.salaryMin), isNotNull(jobs.salaryMax));
const monthlyPay = and(eq(jobs.salaryPeriod, "month"), hasSalary);
// Compare the listed amounts without asserting a period for unverified records.
const listedPay = and(
  or(eq(jobs.salaryPeriod, "month"), isNull(jobs.salaryPeriod)),
  hasSalary,
);
const upperSalary = sql<number>`coalesce(${jobs.salaryMax}, ${jobs.salaryMin})`;
const lowerSalary = sql<number>`coalesce(${jobs.salaryMin}, ${jobs.salaryMax})`;

function orderJobs(sort: JobsFilters["sort"]) {
  const dateOrder = sort === "oldest" ? asc : desc;
  // Do not label a collection date as the posting date. It is only a tie-breaker.
  const byDate = [
    asc(isNull(jobs.postedAt)),
    dateOrder(jobs.postedAt),
    dateOrder(jobs.collectedOn),
    asc(jobs.id),
  ];
  const pay =
    sort === "highestSalary"
      ? monthlyPay
      : sort === "highestListedSalary"
        ? listedPay
        : undefined;
  return pay
    ? [desc(sql`case when ${pay} then ${upperSalary} end`), ...byDate]
    : byDate;
}

function filtersForQuery(filters: JobsFilters) {
  const {
    keyword,
    industry,
    province,
    city,
    education,
    jobTypes,
    workType,
    language,
    salaryRange,
  } = filters;
  const { salaryMin, salaryMax } = salaryRange
    ? SALARY_RANGES[salaryRange]
    : filters;
  return and(
    publicJob,
    keyword
      ? or(
          ...[
            jobs.titleId,
            jobs.titleEn,
            companies.name,
            jobs.requirementsId,
            jobs.requirementsEn,
          ].map(
            // instr treats '%' and '_' as literal characters, not query wildcards.
            (column) => sql`instr(lower(${column}), lower(${keyword})) > 0`,
          ),
        )
      : undefined,
    industry ? inIndustry(industry) : undefined,
    province ? eq(jobs.province, province) : undefined,
    city ? inArray(jobs.city, [...new Set([city, bareCity(city)])]) : undefined,
    education
      ? sql`exists (select 1 from json_each(${jobs.educationLevels}) as level where level.value = ${education})`
      : undefined,
    jobTypes.length ? inArray(jobs.jobType, jobTypes) : undefined,
    workType ? eq(jobs.workType, workType) : undefined,
    language
      ? sql`exists (select 1 from json_each(${jobs.languageRequirements}) as requirement where json_extract(requirement.value, '$.language') = ${language})`
      : undefined,
    salaryRange
      ? listedPay
      : salaryMin !== null || salaryMax !== null
        ? monthlyPay
        : undefined,
    salaryMin !== null ? gte(upperSalary, salaryMin) : undefined,
    salaryMax !== null ? lte(lowerSalary, salaryMax) : undefined,
  );
}

async function getFacets(db: AppDb): Promise<JobListing["facets"]> {
  const rows = await db
    .selectDistinct({
      province: jobs.province,
      city: jobs.city,
      industry: companies.industry,
      monthly: sql<number>`case when ${monthlyPay} then 1 else 0 end`,
    })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(publicJob);

  const industries = new Set<string>();
  const byProvince = new Map<string, Set<string>>();
  for (const { province, city, industry } of rows) {
    industries.add(mainIndustry(industry));
    const cities = byProvince.get(province) ?? new Set<string>();
    cities.add(city);
    byProvince.set(province, cities);
  }
  const compare = (a: string, b: string) => a.localeCompare(b, "id-ID");
  return {
    industries: [...industries].sort(compare),
    regions: [...byProvince.keys()].sort(compare).map((province) => ({
      province,
      cities: [...(byProvince.get(province) ?? [])].sort(compare),
    })),
    hasMonthlySalary: rows.some((row) => row.monthly === 1),
  };
}

export async function browseCatalog(
  db: AppDb,
  filters: JobsFilters,
): Promise<JobListing> {
  const where = filtersForQuery(filters);
  const [counts, facets] = await Promise.all([
    db
      .select({ total: count() })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .where(where),
    getFacets(db),
  ]);
  const total = counts[0]?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / filters.size));
  const page = Math.min(filters.page, pageCount);
  const rows = total
    ? await selectSummaries(db)
        .where(where)
        .orderBy(...orderJobs(filters.sort))
        .limit(filters.size)
        .offset((page - 1) * filters.size)
    : [];

  return {
    items: rows.map(summarize),
    total,
    page,
    size: filters.size,
    hasMore: page < pageCount,
    facets,
  };
}

/** Every open job, with the extra fields matching needs. */
/** Stored skills, or the dictionary skills read from the requirements while the seed leaves them empty. */
const jobSkills = (stored: string[], requirements: string) =>
  stored.length ? stored.map((s) => [s]) : extractSkills(requirements);

export async function listOpenJobs(
  db: AppDb,
): Promise<
  { job: JobSummary; experienceMinYears: number | null; skills: string[][] }[]
> {
  const rows = await db
    .select({
      ...summaryFields,
      experienceMinYears: jobs.experienceMinYears,
      skills: jobs.skills,
      requirements: jobs.requirementsId,
      requirementsEn: jobs.requirementsEn,
    })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(listableJob)
    .orderBy(...orderJobs("newest"));
  return rows.map(
    ({ experienceMinYears, skills, requirements, requirementsEn, ...row }) => ({
      job: summarize(row),
      experienceMinYears,
      skills: jobSkills(skills, requirementsEn ?? requirements),
    }),
  );
}

export async function getJobDetail(
  db: AppDb,
  id: string,
): Promise<JobDetail | null> {
  const result = await getJobDetailWithSkills(db, id);
  return result?.detail ?? null;
}

export async function getJobDetailWithSkills(
  db: AppDb,
  id: string,
): Promise<{ detail: JobDetail; skills: string[][] } | null> {
  if (!id || id.length > 100) return null;
  const [row] = await db
    .select({
      ...summaryFields,
      responsibilities: jobs.responsibilitiesId,
      responsibilitiesEn: jobs.responsibilitiesEn,
      requirements: jobs.requirementsId,
      requirementsEn: jobs.requirementsEn,
      description: jobs.description,
      skills: jobs.skills,
      experienceMinYears: jobs.experienceMinYears,
      experienceMaxYears: jobs.experienceMaxYears,
      workAddress: jobs.workAddress,
      headcount: jobs.headcount,
      companyDescription: companies.descriptionId,
      companyDescriptionEn: companies.descriptionEn,
    })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(and(eq(jobs.id, id), publicJob))
    .limit(1);
  if (!row) return null;

  const industry = eq(companies.industry, row.company.industry);
  const type = eq(jobs.jobType, row.jobType);
  const province = eq(jobs.province, row.province);
  const city = eq(jobs.city, row.city);
  const related = await selectSummaries(db)
    .where(
      and(ne(jobs.id, row.id), listableJob, or(industry, and(type, province))),
    )
    .orderBy(
      desc(industry),
      desc(type),
      desc(province),
      desc(city),
      ...orderJobs("newest"),
    )
    .limit(6);
  const {
    responsibilities,
    responsibilitiesEn,
    requirements,
    requirementsEn,
    description,
    skills,
    experienceMinYears,
    experienceMaxYears,
    workAddress,
    headcount,
    companyDescription,
    companyDescriptionEn,
    ...job
  } = row;

  const detail: JobDetail = {
    job: summarize(job),
    responsibilities,
    responsibilitiesEn,
    requirements,
    requirementsEn,
    description: description && sanitizeDescription(description),
    experience:
      experienceMinYears === null || experienceMaxYears === null
        ? null
        : { minYears: experienceMinYears, maxYears: experienceMaxYears },
    workAddress,
    headcount,
    companyDescription,
    companyDescriptionEn,
    similarJobs: related.map(summarize),
  };
  return { detail, skills: jobSkills(skills, requirementsEn ?? requirements) };
}

export async function listSavedJobs(
  db: AppDb,
  userId: string,
): Promise<JobSummary[]> {
  const rows = await selectSummaries(db)
    .innerJoin(savedJobs, eq(savedJobs.jobId, jobs.id))
    // A saved job may have gone back to its employer's drafts.
    .where(and(eq(savedJobs.userId, userId), publicJob))
    .orderBy(desc(savedJobs.savedAt), desc(savedJobs.jobId));
  return rows.map(summarize);
}

export async function isJobSaved(db: AppDb, userId: string, jobId: string) {
  const saved = await db
    .select({ jobId: savedJobs.jobId })
    .from(savedJobs)
    .where(and(eq(savedJobs.userId, userId), eq(savedJobs.jobId, jobId)))
    .get();
  return saved !== undefined;
}

export async function saveJob(db: AppDb, userId: string, jobId: string) {
  const job = await db
    .select({ id: jobs.id })
    .from(jobs)
    .where(and(eq(jobs.id, jobId), publicJob))
    .get();
  if (!job) return false;

  await db
    .insert(savedJobs)
    .values({ userId, jobId, savedAt: new Date() })
    .onConflictDoNothing({ target: [savedJobs.userId, savedJobs.jobId] });
  return true;
}

export async function removeSavedJob(db: AppDb, userId: string, jobId: string) {
  await db
    .delete(savedJobs)
    .where(and(eq(savedJobs.userId, userId), eq(savedJobs.jobId, jobId)));
}
