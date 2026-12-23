import type { AppDb } from "@employment-star/db";
import { listOpenJobs } from "../jobs/catalog.server";
import type { JobSummary } from "../jobs/jobs.contracts";
import { getResume } from "../resume/resume.server";
import {
  isRelevant,
  MATCH_THRESHOLD,
  matchJob,
  toMatchProfile,
  type Match,
} from "./match";

export const RECOMMENDATION_LIMIT = 6;

export type Recommendation = { job: JobSummary; match: Match };

export async function getRecommendations(
  db: AppDb,
  userId: string,
): Promise<{ cvReady: boolean; items: Recommendation[] }> {
  const { content, jobIntention } = await getResume(db, userId);
  const profile = toMatchProfile(content, jobIntention);
  if (!profile) return { cvReady: false, items: [] };

  // listOpenJobs is newest first and sort is stable, so ties stay newest first.
  const items = (await listOpenJobs(db))
    .map(({ job, experienceMinYears, skills }) => ({
      job,
      asks: { ...job, experienceMinYears, skills },
    }))
    .filter(({ asks }) => isRelevant(profile, asks))
    .map(({ job, asks }) => ({ job, match: matchJob(profile, asks) }))
    .filter((r) => r.match.score >= MATCH_THRESHOLD)
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, RECOMMENDATION_LIMIT);
  return { cvReady: true, items };
}
