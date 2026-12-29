import { desc, eq } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import { parseContent } from "@employment-star/db/resume";
import {
  applications,
  interviews,
  jobs,
  resumeVersions,
} from "@employment-star/db/schema";

import { wallClock } from "./interview";
import { INTERVIEW_TABS, type InterviewTab } from "./labels";

export type InterviewFilters = {
  tab: InterviewTab;
  q: string;
  job: string;
  /** "YYYY-MM-DD" or "". */
  from: string;
  to: string;
};

export function parseInterviewFilters(
  params: URLSearchParams,
): InterviewFilters {
  const read = (key: string) => (params.get(key) ?? "").trim();
  const day = (key: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(read(key)) ? read(key) : "";
  return {
    tab: INTERVIEW_TABS.find((tab) => tab === read("tab")) ?? "all",
    q: read("q").slice(0, 50),
    job: read("job").slice(0, 200),
    from: day("from"),
    to: day("to"),
  };
}

/** The employer's interviews, newest date first, with a count for every tab. */
export async function listInterviews(
  db: AppDb,
  employerUserId: string,
  filters: InterviewFilters,
) {
  // shortcut: filters in memory because the name lives in the résumé JSON; move
  // to SQL once one employer has thousands of interviews.
  const rows = await db
    .select({
      interview: interviews,
      jobId: jobs.id,
      jobTitle: jobs.titleId,
      content: resumeVersions.content,
    })
    .from(interviews)
    .innerJoin(applications, eq(interviews.applicationId, applications.id))
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .leftJoin(
      resumeVersions,
      eq(applications.resumeVersionId, resumeVersions.id),
    )
    .where(eq(jobs.employerUserId, employerUserId))
    .orderBy(desc(interviews.scheduledAt), desc(interviews.applicationId));

  const found = rows
    .map(({ interview, jobId, jobTitle, content }) => ({
      id: interview.applicationId,
      scheduledAt: interview.scheduledAt,
      zone: interview.zone,
      format: interview.format,
      state: interview.state,
      result: interview.result,
      jobId,
      jobTitle,
      name: parseContent(content ?? "").basicInformation?.fullName ?? null,
    }))
    .filter((row) => {
      const day = wallClock(row.scheduledAt, row.zone)
        .toISOString()
        .slice(0, 10);
      return (
        (!filters.job || row.jobId === filters.job) &&
        (!filters.from || day >= filters.from) &&
        (!filters.to || day <= filters.to) &&
        (row.name ?? "").toLowerCase().includes(filters.q.toLowerCase())
      );
    });
  const inTab = (row: (typeof found)[number], tab: InterviewTab) =>
    tab === "all" ||
    row.result === tab ||
    row.state === tab ||
    // A new schedule is still an interview that is planned.
    (tab === "scheduled" && row.state === "rescheduled");
  return {
    rows: found.filter((row) => inTab(row, filters.tab)),
    tabs: INTERVIEW_TABS.map((tab) => ({
      tab,
      count: found.filter((row) => inTab(row, tab)).length,
    })),
  };
}
