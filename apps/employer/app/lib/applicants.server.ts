import { and, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import { isCityOf } from "@employment-star/db/regions";
import {
  interviewMessage,
  progressMessage,
} from "@employment-star/db/repositories/applications.server";
import {
  mergedMonths,
  parseContent,
  type ResumeContent,
} from "@employment-star/db/resume";
import {
  applications,
  contactUnlocks,
  employerPoints,
  interviews,
  jobs,
  messages,
  resumeVersions,
  users,
} from "@employment-star/db/schema";
import { skillCovered } from "@employment-star/db/skills";
import {
  APPLICATION_STATUSES,
  EDUCATION_RANK,
  type EducationLevel,
} from "@employment-star/db/types";

import { type Interview, wallClock } from "./interview";
import { SKILLS_MAX, STARTING_POINTS, UNLOCK_COST } from "./labels";

export type ApplicantFilters = {
  job: string;
  province: string;
  city: string;
  education: string;
  status: string;
  /** An applicant needs all of them. */
  skills: string[];
};

export function parseApplicantFilters(
  params: URLSearchParams,
): ApplicantFilters {
  const read = (key: string) => (params.get(key) ?? "").trim().slice(0, 200);
  const province = read("province");
  const city = read("city");
  const education = read("education");
  const status = read("status");
  const skills = new Map<string, string>();
  for (const raw of params.getAll("skill")) {
    const skill = raw.trim().slice(0, 40);
    if (skill.length >= 2 && !skills.has(skill.toLowerCase()))
      skills.set(skill.toLowerCase(), skill);
  }
  return {
    job: read("job"),
    province,
    // Choosing another province clears the city.
    city: isCityOf(province, city) ? city : "",
    education: Object.hasOwn(EDUCATION_RANK, education) ? education : "",
    status: APPLICATION_STATUSES.find((s) => s === status) ?? "",
    skills: [...skills.values()].slice(0, SKILLS_MAX),
  };
}

// Every read goes through here: an application is visible only to the employer
// who owns its job, and shows the résumé version frozen when the seeker applied.
const selectApplicants = (db: AppDb) =>
  db
    .select({
      application: applications,
      job: {
        id: jobs.id,
        title: jobs.titleId,
        status: jobs.status,
        companyId: jobs.companyId,
        address: jobs.workAddress,
      },
      content: resumeVersions.content,
      completeness: resumeVersions.completeness,
      email: users.email,
      unlockedAt: contactUnlocks.createdAt,
    })
    .from(applications)
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .innerJoin(users, eq(applications.userId, users.id))
    .leftJoin(
      resumeVersions,
      eq(applications.resumeVersionId, resumeVersions.id),
    )
    .leftJoin(
      contactUnlocks,
      and(
        eq(contactUnlocks.companyId, jobs.companyId),
        eq(contactUnlocks.userId, applications.userId),
      ),
    );

function matches(resume: ResumeContent, filters: ApplicantFilters): boolean {
  const info = resume.basicInformation;
  if (filters.province && info?.province !== filters.province) return false;
  if (filters.city && info?.city !== filters.city) return false;
  if (filters.education) {
    const wanted = EDUCATION_RANK[filters.education as EducationLevel];
    // Finished degrees only, the same rule smart matching uses.
    if (
      !resume.education.entries.some(
        (e) => e.end !== null && EDUCATION_RANK[e.degree] >= wanted,
      )
    )
      return false;
  }
  const names = resume.professionalSkills.entries.map((s) => s.name);
  return filters.skills.every((wanted) => skillCovered(names, wanted));
}

const yearMonth = (now: Date) => now.toISOString().slice(0, 7);

const workYears = (resume: ResumeContent, now: Date) =>
  Math.floor(mergedMonths(resume.workHistory.entries, yearMonth(now)) / 12);

export async function listApplicants(
  db: AppDb,
  employerUserId: string,
  filters: ApplicantFilters,
  now = new Date(),
) {
  const status = APPLICATION_STATUSES.find((s) => s === filters.status);
  // shortcut: filters in memory because skill aliases ("JS") live in code; page
  // this in SQL once one employer has thousands of applicants.
  const rows = await selectApplicants(db)
    .where(
      and(
        eq(jobs.employerUserId, employerUserId),
        filters.job ? eq(jobs.id, filters.job) : undefined,
        status ? eq(applications.status, status) : undefined,
      ),
    )
    .orderBy(desc(applications.createdAt), desc(applications.id));
  return rows
    .map((row) => ({ ...row, resume: parseContent(row.content ?? "") }))
    .filter(({ resume }) => matches(resume, filters))
    .map(({ application, job, resume, completeness, unlockedAt }) => ({
      id: application.id,
      status: application.status,
      appliedAt: application.createdAt,
      jobTitle: job.title,
      canInvite: canInvite(application.status, job.status),
      name: resume.basicInformation?.fullName ?? null,
      city: resume.basicInformation?.city ?? null,
      education:
        [...resume.education.entries]
          .sort((a, b) => EDUCATION_RANK[b.degree] - EDUCATION_RANK[a.degree])
          .map(({ degree, major }) => ({ degree, major }))[0] ?? null,
      years: workYears(resume, now),
      skills: resume.professionalSkills.entries.slice(0, 3).map((s) => s.name),
      completeness: completeness ?? 0,
      unlocked: unlockedAt !== null,
    }));
}

function canInvite(status: string, jobStatus: string | null) {
  return status !== "not_suitable" && jobStatus !== "closed";
}

/** "+6281234567890" becomes "+62 812-****-7890". */
export function maskPhone(phone: string): string {
  return phone.length < 10
    ? "****"
    : `${phone.slice(0, 3)} ${phone.slice(3, 6)}-****-${phone.slice(-4)}`;
}

export function maskEmail(email: string): string {
  return `${email.slice(0, 1)}***${email.slice(email.lastIndexOf("@"))}`;
}

async function findApplicant(
  db: AppDb,
  employerUserId: string,
  applicationId: string,
) {
  const [row] = await selectApplicants(db)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(jobs.employerUserId, employerUserId),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Full contact details leave the server only after the company unlocked them. */
export async function getApplicant(
  db: AppDb,
  employerUserId: string,
  applicationId: string,
  now = new Date(),
) {
  const row = await findApplicant(db, employerUserId, applicationId);
  if (!row) return null;
  const { basicInformation: info, ...sections } = parseContent(
    row.content ?? "",
  );
  const unlocked = row.unlockedAt !== null;
  const phone = info?.whatsapp ?? null;
  return {
    id: row.application.id,
    status: row.application.status,
    appliedAt: row.application.createdAt,
    message: row.application.messageToEmployer,
    job: { title: row.job.title, address: row.job.address },
    canInvite: canInvite(row.application.status, row.job.status),
    completeness: row.completeness ?? 0,
    name: info?.fullName ?? null,
    city: info?.city ?? null,
    province: info?.province ?? null,
    years: workYears({ ...sections, basicInformation: info }, now),
    sections,
    contact: {
      unlocked,
      phone: phone && (unlocked ? phone : maskPhone(phone)),
      email: row.email && (unlocked ? row.email : maskEmail(row.email)),
      linkedinUrl: unlocked ? info?.linkedinUrl || null : null,
    },
  };
}

export async function getPoints(
  db: AppDb,
  employerUserId: string,
): Promise<number> {
  const [row] = await db
    .select({ balance: employerPoints.balance })
    .from(employerPoints)
    .where(eq(employerPoints.employerUserId, employerUserId));
  return row?.balance ?? STARTING_POINTS;
}

/** Charges once per company and candidate, however often it is called. */
export async function unlockContact(
  db: AppDb,
  employerUserId: string,
  applicationId: string,
): Promise<"unlocked" | "not_enough_points" | "not_found"> {
  const row = await findApplicant(db, employerUserId, applicationId);
  if (!row) return "not_found";
  const { companyId } = row.job;
  const { userId } = row.application;
  const requestId = crypto.randomUUID();
  // One batch is one transaction: the balance check, the unlock and the charge
  // all happen, or none does.
  await db.batch([
    db
      .insert(employerPoints)
      .values({ employerUserId, balance: STARTING_POINTS })
      .onConflictDoNothing(),
    db
      .insert(contactUnlocks)
      .select(
        db
          .select({
            companyId: sql`${companyId}`.as("company_id"),
            userId: sql`${userId}`.as("user_id"),
            requestId: sql`${requestId}`.as("request_id"),
            cost: sql`${UNLOCK_COST}`.as("cost"),
            createdAt: sql`${Date.now()}`.as("created_at"),
          })
          .from(employerPoints)
          .where(
            and(
              eq(employerPoints.employerUserId, employerUserId),
              gte(employerPoints.balance, UNLOCK_COST),
            ),
          ),
      )
      .onConflictDoNothing(),
    db
      .update(employerPoints)
      .set({ balance: sql`${employerPoints.balance} - ${UNLOCK_COST}` })
      .where(
        and(
          eq(employerPoints.employerUserId, employerUserId),
          sql`EXISTS (SELECT 1 FROM contact_unlocks WHERE request_id = ${requestId})`,
        ),
      ),
  ]);
  const after = await findApplicant(db, employerUserId, applicationId);
  return after?.unlockedAt ? "unlocked" : "not_enough_points";
}

/** Tells the seeker, and cancels an interview that is still ahead. */
export async function rejectApplicant(
  db: AppDb,
  employerUserId: string,
  applicationId: string,
  reason: string,
): Promise<boolean> {
  const row = await findApplicant(db, employerUserId, applicationId);
  if (!row || row.application.status === "not_suitable") return false;
  const updatedAt = new Date();
  const status = "not_suitable" as const;
  await db.batch([
    db
      .update(applications)
      .set({ status, updatedAt })
      .where(eq(applications.id, applicationId)),
    db
      .update(interviews)
      .set({ state: "cancelled", updatedAt })
      .where(
        and(
          eq(interviews.applicationId, applicationId),
          inArray(interviews.state, ["scheduled", "confirmed", "rescheduled"]),
        ),
      ),
    // A fixed id: a double click cannot notify the seeker twice.
    db
      .insert(messages)
      .values(
        progressMessage(
          { ...row.application, status },
          row.job.title,
          reason,
          `rejected-${applicationId}`,
        ),
      )
      .onConflictDoNothing(),
  ]);
  return true;
}

/**
 * Saves the interview and sends the invitation to the seeker's message centre.
 * Inviting again replaces the schedule. `requestId` comes from the form, so
 * sending the same form twice sends one invitation.
 */
export async function inviteToInterview(
  db: AppDb,
  employerUserId: string,
  applicationId: string,
  interview: Interview,
  requestId: string,
): Promise<boolean> {
  const row = await findApplicant(db, employerUserId, applicationId);
  if (!row || !canInvite(row.application.status, row.job.status)) return false;
  const messageId = `interview-${applicationId}-${requestId}`;
  const [sent] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(eq(messages.id, messageId));
  if (sent) return true;
  const [previous] = await db
    .select({ state: interviews.state })
    .from(interviews)
    .where(eq(interviews.applicationId, applicationId));

  const now = new Date();
  const schedule = {
    ...interview,
    state: previous ? ("rescheduled" as const) : ("scheduled" as const),
    result: "pending" as const,
    updatedAt: now,
  };
  const time = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(wallClock(interview.scheduledAt, interview.zone));
  const status = "interview_invited" as const;
  await db.batch([
    db
      .insert(interviews)
      .values({ applicationId, createdAt: now, ...schedule })
      .onConflictDoUpdate({ target: interviews.applicationId, set: schedule }),
    db
      .insert(messages)
      .values(
        interviewMessage(
          row.application,
          {
            time: `${time} ${interview.zone}`,
            format: interview.format,
            details: [
              interview.address,
              interview.contactNote,
              interview.message,
            ]
              .filter(Boolean)
              .join("\n"),
            link: interview.meetingLink ?? "",
            state: schedule.state,
          },
          messageId,
        ),
      )
      .onConflictDoNothing(),
    ...(row.application.status === status
      ? []
      : [
          db
            .update(applications)
            .set({ status, updatedAt: now })
            .where(
              and(
                eq(applications.id, applicationId),
                ne(applications.status, "not_suitable"),
              ),
            ),
          db
            .insert(messages)
            .values(
              progressMessage(
                { ...row.application, status },
                row.job.title,
                undefined,
                `invited-${applicationId}`,
              ),
            )
            .onConflictDoNothing(),
        ]),
  ]);
  return true;
}
