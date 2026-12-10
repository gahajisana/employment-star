// Application service layer (F20-F23). Pages and API routes are thin
// wrappers over these functions; all application-status writes go through
// updateApplicationStatus so messages stay in sync.
import { and, count, desc, eq, lt, or } from "drizzle-orm";

import type { AppDb } from "../db/index.server";
import {
  applications,
  companies,
  jobs,
  type ApplicationRecord,
} from "../db/schema";
import { getApplyCheck } from "../resume/resume.server";
import type { CompletenessPart } from "../resume/completeness";
import { writeApplicationProgressMessage } from "./messages.server";
import {
  APPLICATION_STATUSES,
  MESSAGE_TO_EMPLOYER_MAX,
  type ApplicationStatus,
} from "./types";

export type ApplyResult =
  | { ok: true; application: ApplicationRecord; created: boolean }
  | {
      ok: false;
      code: "resume_incomplete";
      percent: number;
      missing: CompletenessPart[];
    }
  | { ok: false; code: "job_closed" | "job_not_found" | "message_too_long" };

/**
 * Submits an application. Server-authoritative checks, in spec order
 * (P04): job open -> duplicate -> completeness >= 70%. Duplicate applies
 * are idempotent: the existing application is returned with created=false.
 */
export async function applyForJob(
  db: AppDb,
  userId: string,
  jobId: string,
  messageToEmployer?: string,
): Promise<ApplyResult> {
  if (
    messageToEmployer != null &&
    [...messageToEmployer].length > MESSAGE_TO_EMPLOYER_MAX
  ) {
    return { ok: false, code: "message_too_long" };
  }

  const [job] = await db
    .select({ id: jobs.id, status: jobs.status })
    .from(jobs)
    .where(eq(jobs.id, jobId))
    .limit(1);
  if (!job) return { ok: false, code: "job_not_found" };
  if (job.status === "closed") return { ok: false, code: "job_closed" };

  const existing = await getApplication(db, userId, jobId);
  if (existing) return { ok: true, application: existing, created: false };

  // Recomputed from stored content; the client gate is UX only.
  const check = await getApplyCheck(db, userId);
  if (!check.canApply) {
    return {
      ok: false,
      code: "resume_incomplete",
      percent: check.percent,
      missing: check.missing,
    };
  }

  const now = new Date();
  const record: ApplicationRecord = {
    id: crypto.randomUUID(),
    userId,
    jobId,
    resumeVersionId: check.versionId,
    status: "delivered",
    messageToEmployer: messageToEmployer?.trim() || null,
    attachmentKey: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(applications).values(record);
  await writeApplicationProgressMessage(db, record);
  return { ok: true, application: record, created: true };
}

export async function getApplication(
  db: AppDb,
  userId: string,
  jobId: string,
): Promise<ApplicationRecord | null> {
  const [row] = await db
    .select()
    .from(applications)
    .where(and(eq(applications.userId, userId), eq(applications.jobId, jobId)))
    .limit(1);
  return row ?? null;
}

export type ApplicationListItem = {
  id: string;
  status: ApplicationStatus;
  createdAt: Date;
  updatedAt: Date;
  job: {
    id: string;
    title: string;
    titleEn: string | null;
    city: string;
    company: string;
  };
};

export const APPLICATIONS_PAGE_SIZE = 10;

/** Applications per status, every status present (0 when none). */
export async function countApplicationsByStatus(
  db: AppDb,
  userId: string,
): Promise<Record<ApplicationStatus, number>> {
  const rows = await db
    .select({ status: applications.status, n: count() })
    .from(applications)
    .where(eq(applications.userId, userId))
    .groupBy(applications.status);
  const counts = Object.fromEntries(
    APPLICATION_STATUSES.map((s) => [s, 0]),
  ) as Record<ApplicationStatus, number>;
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/** Newest first; cursor is the previous page's last createdAt+id pair. */
export async function listApplications(
  db: AppDb,
  userId: string,
  options: { status?: ApplicationStatus; cursor?: string; limit?: number } = {},
): Promise<{ items: ApplicationListItem[]; nextCursor: string | null }> {
  const limit = options.limit ?? APPLICATIONS_PAGE_SIZE;
  const conditions = [eq(applications.userId, userId)];
  if (options.status) conditions.push(eq(applications.status, options.status));
  if (options.cursor) {
    const [createdAt, id] = options.cursor.split("_");
    const ts = Number(createdAt);
    if (Number.isFinite(ts)) {
      conditions.push(
        or(
          lt(applications.createdAt, new Date(ts)),
          and(
            eq(applications.createdAt, new Date(ts)),
            lt(applications.id, id),
          ),
        )!,
      );
    }
  }
  const rows = await db
    .select({
      id: applications.id,
      status: applications.status,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      jobId: jobs.id,
      title: jobs.titleId,
      titleEn: jobs.titleEn,
      city: jobs.city,
      company: companies.name,
    })
    .from(applications)
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(and(...conditions))
    .orderBy(desc(applications.createdAt), desc(applications.id))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map(({ jobId, title, titleEn, city, company, ...rest }) => ({
      ...rest,
      job: { id: jobId, title, titleEn, city, company },
    })),
    nextCursor:
      rows.length > limit && last
        ? `${last.createdAt.getTime()}_${last.id}`
        : null,
  };
}

/**
 * Everything the apply pre-check screen (P04) needs in one call: job
 * state, existing application, and the completeness gate.
 */
export async function getApplicationState(
  db: AppDb,
  userId: string,
  jobId: string,
): Promise<{
  jobOpen: boolean;
  existing: ApplicationRecord | null;
  percent: number;
  missing: CompletenessPart[];
  canApply: boolean;
}> {
  const [job] = await db
    .select({ status: jobs.status })
    .from(jobs)
    .where(eq(jobs.id, jobId))
    .limit(1);
  const [existing, check] = await Promise.all([
    getApplication(db, userId, jobId),
    getApplyCheck(db, userId),
  ]);
  return {
    jobOpen: job != null && job.status !== "closed",
    existing,
    percent: check.percent,
    missing: check.missing,
    canApply: check.canApply,
  };
}

/**
 * The only way an application status changes. Writes an
 * application_progress message so the message centre always has a trace.
 */
export async function updateApplicationStatus(
  db: AppDb,
  applicationId: string,
  status: ApplicationStatus,
): Promise<ApplicationRecord | null> {
  const now = new Date();
  const [row] = await db
    .update(applications)
    .set({ status, updatedAt: now })
    .where(eq(applications.id, applicationId))
    .returning();
  if (!row) return null;
  await writeApplicationProgressMessage(db, row);
  return row;
}
