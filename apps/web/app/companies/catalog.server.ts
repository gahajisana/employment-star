import { and, asc, count, desc, eq, isNull, or, sql } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import { publicJobStatus } from "@employment-star/db/job-status";
import { companies, jobs } from "@employment-star/db/schema";
import { companyLogoUrl } from "../jobs/logos";
import { COMPANIES_PAGE_SIZE, type CompanyFilters } from "./browse";
import { mainIndustries } from "./industry";

// Only expose public catalog fields, never the collection and sourcing metadata.
const companyFields = {
  id: companies.id,
  name: companies.name,
  industry: companies.industry,
  city: companies.city,
  province: companies.province,
  size: companies.size,
  logoKey: companies.logoKey,
};

function withPublicLogo<T extends { logoKey: string | null }>({
  logoKey,
  ...company
}: T) {
  return { ...company, logoUrl: companyLogoUrl(logoKey) };
}

// Unknown status is common in the imported catalog. Include those listings,
// but don't claim they're open. Counts and profile listings share this rule.
export const listableJob = or(eq(publicJobStatus, "open"), isNull(jobs.status));

/** Any company whose label names the industry: "FinTech" finds "FinTech / Digital
    Banking" and "IT Services / FinTech Solutions". */
export const inIndustry = (industry: string) =>
  sql`instr(lower(${companies.industry}), lower(${industry})) > 0`;

export async function browseCompanies(db: AppDb, filters: CompanyFilters) {
  const { keyword, industry } = filters;
  const where = and(
    keyword
      ? sql`instr(lower(${companies.name}), lower(${keyword})) > 0`
      : undefined,
    industry ? inIndustry(industry) : undefined,
  );
  const [counts, industries] = await Promise.all([
    db.select({ total: count() }).from(companies).where(where),
    db.select({ industry: companies.industry }).from(companies),
  ]);
  const total = counts[0]?.total ?? 0;
  const page = Math.min(
    filters.page,
    Math.max(1, Math.ceil(total / COMPANIES_PAGE_SIZE)),
  );
  const rows = total
    ? await db
        .select({ ...companyFields, jobCount: count(jobs.id) })
        .from(companies)
        .leftJoin(jobs, and(eq(jobs.companyId, companies.id), listableJob))
        .where(where)
        .groupBy(companies.id)
        .orderBy(asc(sql`${companies.name} collate nocase`), asc(companies.id))
        .limit(COMPANIES_PAGE_SIZE)
        .offset((page - 1) * COMPANIES_PAGE_SIZE)
    : [];

  return {
    items: rows.map((row) => withPublicLogo(row)),
    total,
    page,
    industries: mainIndustries(industries.map(({ industry }) => industry)),
  };
}

/** Companies with the most listable jobs first, for the Home strip. */
export async function listHiringCompanies(
  db: AppDb,
  keyword: string,
  limit: number,
) {
  const rows = await db
    .select({ ...companyFields, jobCount: count(jobs.id) })
    .from(companies)
    .innerJoin(jobs, and(eq(jobs.companyId, companies.id), listableJob))
    .where(
      keyword
        ? sql`instr(lower(${companies.name}), lower(${keyword})) > 0`
        : undefined,
    )
    .groupBy(companies.id)
    .orderBy(desc(count(jobs.id)), asc(companies.name))
    .limit(limit);
  return rows.map((row) => withPublicLogo(row));
}
export type HiringCompany = Awaited<
  ReturnType<typeof listHiringCompanies>
>[number];

function publicWebsiteUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export async function getCompanyProfile(db: AppDb, id: string) {
  if (!id || id.length > 100) return null;
  const [company] = await db
    .select({
      ...companyFields,
      descriptionId: companies.descriptionId,
      descriptionEn: companies.descriptionEn,
      websiteUrl: companies.websiteUrl,
    })
    .from(companies)
    .where(eq(companies.id, id))
    .limit(1);
  if (!company) return null;

  const listings = await db
    .select({
      id: jobs.id,
      title: jobs.titleId,
      titleEn: jobs.titleEn,
      province: jobs.province,
      city: jobs.city,
      jobType: jobs.jobType,
      workType: jobs.workType,
      salaryMin: jobs.salaryMin,
      salaryMax: jobs.salaryMax,
      salaryPeriod: jobs.salaryPeriod,
      status: jobs.status,
    })
    .from(jobs)
    .where(and(eq(jobs.companyId, id), listableJob))
    .orderBy(
      desc(jobs.status),
      desc(jobs.postedAt),
      desc(jobs.collectedOn),
      asc(jobs.id),
    );
  return {
    company: {
      ...withPublicLogo(company),
      websiteUrl: publicWebsiteUrl(company.websiteUrl),
    },
    listings,
  };
}
