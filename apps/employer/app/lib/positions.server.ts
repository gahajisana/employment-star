import { and, count, desc, eq, inArray, sql } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import { applications, companies, jobs } from "@employment-star/db/schema";
import type { JobStatus } from "@employment-star/db/types";

/** Which states a position may come from. A published job never becomes a draft again. */
const FROM = {
  open: ["draft", "closed"],
  closed: ["open"],
} satisfies Partial<Record<JobStatus, JobStatus[]>>;

export async function listMyPositions(db: AppDb, employerUserId: string) {
  return db
    .select({
      id: jobs.id,
      title: jobs.titleId,
      companyName: companies.name,
      city: jobs.city,
      status: jobs.status,
      postedAt: jobs.postedAt,
      applicants: count(applications.id),
    })
    .from(jobs)
    .innerJoin(companies, eq(jobs.companyId, companies.id))
    .leftJoin(applications, eq(applications.jobId, jobs.id))
    .where(eq(jobs.employerUserId, employerUserId))
    .groupBy(jobs.id)
    .orderBy(desc(jobs.collectedOn), desc(jobs.id));
}

/** False when the job is not this employer's, or is not in a state that allows the change. */
export async function setPositionStatus(
  db: AppDb,
  employerUserId: string,
  jobId: string,
  status: string,
  now = new Date(),
): Promise<boolean> {
  if (status !== "open" && status !== "closed") return false;
  const changed = await db
    .update(jobs)
    .set({
      status,
      // First publish sets the posting date; reopening keeps it.
      ...(status === "open" && {
        postedAt: sql`coalesce(${jobs.postedAt}, ${now.toISOString().slice(0, 10)})`,
      }),
    })
    .where(
      and(
        eq(jobs.id, jobId),
        eq(jobs.employerUserId, employerUserId),
        inArray(jobs.status, FROM[status]),
      ),
    )
    .returning({ id: jobs.id });
  return changed.length > 0;
}
