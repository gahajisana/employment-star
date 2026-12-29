import { count, desc, eq, isNull, ne, or, sql } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import {
  companies,
  employerUsers,
  jobs,
  type EmployerUserRecord,
} from "@employment-star/db/schema";
import { isCityOf } from "@employment-star/db/regions";
import {
  JOB_TYPES,
  WORK_TYPES,
  type JobStatus,
  type JobType,
  type WorkType,
} from "@employment-star/db/types";

import { NEW_COMPANY_VALUE } from "./constants";

export { NEW_COMPANY_VALUE };

export interface CompanyOption {
  id: string;
  name: string;
  province: string;
  city: string;
  logoKey: string | null;
}

export interface RecentJob {
  id: string;
  title: string;
  companyName: string;
  companyLogoKey: string | null;
  city: string;
  province: string;
  jobType: string;
  workType: string;
  origin: "seed" | "employer";
  status: JobStatus | null;
  postedAt: string | null;
  collectedOn: string;
}

export interface EmployerStats {
  jobs: number;
  employerJobs: number;
  companies: number;
  employerUsers: number;
}

export function isJobType(value: string): value is JobType {
  return (JOB_TYPES as readonly string[]).includes(value);
}

export function isWorkType(value: string): value is WorkType {
  return (WORK_TYPES as readonly string[]).includes(value);
}

export async function getEmployerStats(db: AppDb): Promise<EmployerStats> {
  const [jobRow] = await db.select({ value: count() }).from(jobs);
  const [employerJobRow] = await db
    .select({ value: count() })
    .from(jobs)
    .where(eq(jobs.origin, "employer"));
  const [companyRow] = await db.select({ value: count() }).from(companies);
  const [employerUserRow] = await db
    .select({ value: count() })
    .from(employerUsers);
  return {
    jobs: Number(jobRow?.value ?? 0),
    employerJobs: Number(employerJobRow?.value ?? 0),
    companies: Number(companyRow?.value ?? 0),
    employerUsers: Number(employerUserRow?.value ?? 0),
  };
}

export async function listCompanyOptions(db: AppDb): Promise<CompanyOption[]> {
  return db
    .select({
      id: companies.id,
      name: companies.name,
      province: companies.province,
      city: companies.city,
      logoKey: companies.logoKey,
    })
    .from(companies)
    .orderBy(companies.name)
    .limit(100);
}

export async function getCompanyLogoKey(
  db: AppDb,
  companyId: string,
): Promise<{ logoKey: string | null } | null> {
  const [company] = await db
    .select({ logoKey: companies.logoKey })
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);
  return company ?? null;
}

export async function setCompanyLogoKey(
  db: AppDb,
  companyId: string,
  logoKey: string,
): Promise<void> {
  await db
    .update(companies)
    .set({ logoKey })
    .where(eq(companies.id, companyId));
}

export async function listRecentJobs(
  db: AppDb,
  limit = 12,
): Promise<RecentJob[]> {
  return (
    db
      .select({
        id: jobs.id,
        title: jobs.titleId,
        companyName: companies.name,
        companyLogoKey: companies.logoKey,
        city: jobs.city,
        province: jobs.province,
        jobType: jobs.jobType,
        workType: jobs.workType,
        origin: jobs.origin,
        status: jobs.status,
        postedAt: jobs.postedAt,
        collectedOn: jobs.collectedOn,
      })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      // This list is public; drafts belong to their employer only.
      .where(or(isNull(jobs.status), ne(jobs.status, "draft")))
      .orderBy(
        desc(sql`coalesce(${jobs.postedAt}, ${jobs.collectedOn})`),
        desc(jobs.id),
      )
      .limit(limit)
  );
}

export interface CreateEmployerJobInput {
  title: string;
  companyId: string;
  newCompanyName: string;
  city: string;
  province: string;
  jobType: string;
  workType: string;
  responsibilities: string;
  requirements: string;
  logoKey?: string | null;
  draft?: boolean;
}

function todayIso(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Inserts an employer-created job into the shared catalog. If the employer
 * chose to create a new company, that company row is inserted first so the
 * posting can point at it.
 */
export async function createEmployerJob(
  db: AppDb,
  employer: EmployerUserRecord,
  input: CreateEmployerJobInput,
  now = new Date(),
): Promise<{ jobId: string; companyId: string }> {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    throw new Error("Job title must be between 3 and 140 characters.");
  }

  const jobType: JobType = isJobType(input.jobType)
    ? input.jobType
    : "fullTime";
  const workType: WorkType = isWorkType(input.workType)
    ? input.workType
    : "onSite";
  const today = todayIso(now);

  let companyId = input.companyId;
  let city = input.city.trim();
  let province = input.province.trim();
  let newCompanyName = "";
  let existingCompany: typeof companies.$inferSelect | null = null;

  if (!companyId || companyId === NEW_COMPANY_VALUE) {
    newCompanyName = input.newCompanyName.trim();
    if (newCompanyName.length < 2 || newCompanyName.length > 120) {
      throw new Error("New company name must be between 2 and 120 characters.");
    }
    if (!city && !province) {
      city = "Jakarta Selatan";
      province = "DKI Jakarta";
    }
  } else {
    const [company] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .limit(1);
    if (!company) {
      throw new Error("Selected company no longer exists.");
    }
    existingCompany = company;
    if (!city) city = company.city;
    if (!province) province = company.province;
  }

  if (!city || !province) {
    throw new Error("City and province are required.");
  }
  if (!isCityOf(province, city)) {
    throw new Error("City must be in the selected province.");
  }

  if (existingCompany) {
    companyId = existingCompany.id;
    if (input.logoKey) {
      await db
        .update(companies)
        .set({ logoKey: input.logoKey })
        .where(eq(companies.id, companyId));
    }
  } else {
    companyId = `emp-cmp-${crypto.randomUUID()}`;
    await db.insert(companies).values({
      id: companyId,
      name: newCompanyName,
      industry: "Teknologi",
      province,
      city,
      logoKey: input.logoKey ?? null,
      sourceUrl: "employer-demo",
      collectedOn: today,
      collector: "employer-demo",
    });
  }

  const responsibilities =
    input.responsibilities.trim() ||
    "Responsibilities to be confirmed by the employer.";
  const requirements =
    input.requirements.trim() ||
    "Requirements to be confirmed by the employer.";

  const jobId = `emp-job-${crypto.randomUUID()}`;
  await db.insert(jobs).values({
    id: jobId,
    companyId,
    titleId: title,
    titleEn: title,
    responsibilitiesId: responsibilities,
    responsibilitiesEn: responsibilities,
    requirementsId: requirements,
    requirementsEn: requirements,
    province,
    city,
    jobType,
    workType,
    headcount: 1,
    postedAt: input.draft ? null : today,
    status: input.draft ? "draft" : "open",
    origin: "employer",
    employerUserId: employer.id,
    sourceUrl: "employer-demo",
    collectedOn: today,
    collector: "employer-demo",
  });

  return { jobId, companyId };
}
