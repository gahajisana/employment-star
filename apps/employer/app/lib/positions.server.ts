import { and, count, desc, eq, exists, sql } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import {
  descriptionText,
  textToDescription,
} from "@employment-star/db/description";
import {
  applications,
  companies,
  employerQuotas,
  jobs,
} from "@employment-star/db/schema";
import type { EducationLevel, JobStatus } from "@employment-star/db/types";

import { PUBLISH_COST, STARTING_QUOTA } from "./constants";
import {
  EDUCATION_OPTIONS,
  EXPERIENCE,
  type ExperienceKey,
  type Position,
  TITLE_MAX,
  today,
} from "./position";

const mine = (employerUserId: string, jobId: string, status?: JobStatus) =>
  and(
    eq(jobs.id, jobId),
    eq(jobs.employerUserId, employerUserId),
    status && eq(jobs.status, status),
  );

export async function listMyPositions(db: AppDb, employerUserId: string) {
  return db
    .select({
      id: jobs.id,
      title: jobs.titleId,
      city: jobs.city,
      jobType: jobs.jobType,
      salaryMin: jobs.salaryMin,
      salaryMax: jobs.salaryMax,
      salaryPeriod: jobs.salaryPeriod,
      status: jobs.status,
      deadline: jobs.deadline,
      updatedAt: jobs.updatedAt,
      collectedOn: jobs.collectedOn,
      applicants: count(applications.id),
      newApplicants: sql<number>`count(case when ${applications.status} = 'delivered' then 1 end)`,
    })
    .from(jobs)
    .leftJoin(applications, eq(applications.jobId, jobs.id))
    .where(eq(jobs.employerUserId, employerUserId))
    .groupBy(jobs.id)
    .orderBy(
      desc(
        sql`coalesce(${jobs.updatedAt}, unixepoch(${jobs.collectedOn}) * 1000)`,
      ),
      desc(jobs.id),
    );
}

export async function getPublishQuota(
  db: AppDb,
  employerUserId: string,
): Promise<number> {
  const [row] = await db
    .select({ publishes: employerQuotas.publishes })
    .from(employerQuotas)
    .where(eq(employerQuotas.employerUserId, employerUserId));
  return row?.publishes ?? STARTING_QUOTA;
}

/**
 * The company of the employer's latest position.
 * shortcut: accounts are not tied to a company yet; use the company profile
 * once employer registration sets it.
 */
export async function getMyCompanyId(
  db: AppDb,
  employerUserId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ id: jobs.companyId })
    .from(jobs)
    .where(eq(jobs.employerUserId, employerUserId))
    .orderBy(desc(jobs.updatedAt), desc(jobs.collectedOn), desc(jobs.id))
    .limit(1);
  return row?.id ?? null;
}

export async function getPosition(
  db: AppDb,
  employerUserId: string,
  jobId: string,
): Promise<{ status: JobStatus; position: Position } | null> {
  const [job] = await db.select().from(jobs).where(mine(employerUserId, jobId));
  if (!job) return null;
  const experience = (Object.keys(EXPERIENCE) as ExperienceKey[]).find(
    (key) =>
      EXPERIENCE[key][0] === job.experienceMinYears &&
      EXPERIENCE[key][1] === job.experienceMaxYears,
  );
  return {
    status: job.status ?? "open",
    position: {
      title: job.titleId,
      companyName: "",
      jobType: job.jobType,
      workType: job.workType,
      province: job.province,
      city: job.city,
      workAddress: job.workAddress ?? "",
      // The period is only stored when the salary is not negotiable.
      negotiable: job.salaryPeriod === null,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryPeriod: job.salaryPeriod ?? "month",
      education:
        EDUCATION_OPTIONS.find((level) =>
          job.educationLevels.includes(level),
        ) ?? "",
      experience: experience ?? "0",
      skills: job.skills,
      description:
        job.description ??
        textToDescription(`${job.responsibilitiesId}\n${job.requirementsId}`),
      deadline: job.deadline ?? "",
    },
  };
}

function columns(position: Position, now: Date) {
  const [experienceMinYears, experienceMaxYears] =
    EXPERIENCE[position.experience];
  const educationLevels: EducationLevel[] =
    position.education === "highSchool"
      ? ["highSchool", "vocationalHighSchool"]
      : position.education
        ? [position.education]
        : [];
  return {
    titleId: position.title,
    titleEn: null,
    jobType: position.jobType,
    workType: position.workType,
    province: position.province,
    city: position.city,
    workAddress: position.workAddress || null,
    salaryMin: position.salaryMin,
    salaryMax: position.salaryMax,
    salaryPeriod: position.negotiable ? null : position.salaryPeriod,
    educationLevels,
    experienceMinYears,
    experienceMaxYears,
    skills: position.skills,
    description: position.description,
    responsibilitiesId: "",
    responsibilitiesEn: null,
    requirementsId: descriptionText(position.description),
    requirementsEn: null,
    deadline: position.deadline || null,
    updatedAt: now,
  };
}

const provenance = (now: Date) => ({
  sourceUrl: "employer",
  collector: "employer",
  collectedOn: today(now),
});

/** Saves a new draft. Without a company yet, `companyName` creates one. */
export async function createDraft(
  db: AppDb,
  employerUserId: string,
  position: Position,
  now = new Date(),
): Promise<string> {
  const id = `emp-job-${crypto.randomUUID()}`;
  const current = await getMyCompanyId(db, employerUserId);
  const companyId = current ?? `emp-cmp-${crypto.randomUUID()}`;
  const insertJob = db.insert(jobs).values({
    id,
    companyId,
    ...columns(position, now),
    status: "draft",
    origin: "employer",
    employerUserId,
    ...provenance(now),
  });
  if (current) await insertJob;
  else
    await db.batch([
      db.insert(companies).values({
        id: companyId,
        name: position.companyName,
        // shortcut: same default as the demo form until the company profile exists.
        industry: "Teknologi",
        province: position.province,
        city: position.city,
        ...provenance(now),
      }),
      insertJob,
    ]);
  return id;
}

/** False when the position left `status` in the meantime, or is not this employer's. */
export async function updatePosition(
  db: AppDb,
  employerUserId: string,
  jobId: string,
  status: "draft" | "open",
  position: Position,
  now = new Date(),
): Promise<boolean> {
  const changed = await db
    .update(jobs)
    .set(columns(position, now))
    .where(mine(employerUserId, jobId, status))
    .returning({ id: jobs.id });
  return changed.length > 0;
}

/** Charges the quota once and publishes, or does neither. */
export async function publishPosition(
  db: AppDb,
  employerUserId: string,
  jobId: string,
  now = new Date(),
): Promise<"published" | "noQuota" | "notDraft"> {
  if ((await getPublishQuota(db, employerUserId)) < PUBLISH_COST)
    return "noQuota";
  const draft = mine(employerUserId, jobId, "draft");
  // One batch is one transaction. If another request took the last quota, the
  // CHECK on `publishes` fails and nothing is published.
  const [, , published] = await db.batch([
    db
      .insert(employerQuotas)
      .values({ employerUserId, publishes: STARTING_QUOTA })
      .onConflictDoNothing(),
    db
      .update(employerQuotas)
      .set({ publishes: sql`${employerQuotas.publishes} - ${PUBLISH_COST}` })
      .where(
        and(
          eq(employerQuotas.employerUserId, employerUserId),
          exists(db.select({ id: jobs.id }).from(jobs).where(draft)),
        ),
      ),
    db
      .update(jobs)
      .set({ status: "open", postedAt: today(now), updatedAt: now })
      .where(draft)
      .returning({ id: jobs.id }),
  ]);
  return published.length > 0 ? "published" : "notDraft";
}

/** Live to recycle bin, or recycle bin back to draft; never straight to live. */
export async function movePosition(
  db: AppDb,
  employerUserId: string,
  jobId: string,
  to: "closed" | "draft",
  now = new Date(),
): Promise<boolean> {
  const changed = await db
    .update(jobs)
    .set({ status: to, updatedAt: now })
    .where(mine(employerUserId, jobId, to === "closed" ? "open" : "closed"))
    .returning({ id: jobs.id });
  return changed.length > 0;
}

/** A new draft with the same fields, except the posting date and the deadline. */
export async function copyPosition(
  db: AppDb,
  employerUserId: string,
  jobId: string,
  nameCopy: (title: string) => string,
  now = new Date(),
): Promise<boolean> {
  const [job] = await db.select().from(jobs).where(mine(employerUserId, jobId));
  if (!job) return false;
  const suffix = nameCopy("").length;
  const rename = (title: string) =>
    nameCopy(title.slice(0, TITLE_MAX - suffix).trimEnd());
  await db.insert(jobs).values({
    ...job,
    id: `emp-job-${crypto.randomUUID()}`,
    titleId: rename(job.titleId),
    titleEn: job.titleEn && rename(job.titleEn),
    status: "draft",
    postedAt: null,
    deadline: null,
    updatedAt: now,
    ...provenance(now),
  });
  return true;
}
