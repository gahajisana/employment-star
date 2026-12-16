import { bareCity } from "../data/regions";
import type { EducationLevel, WorkType } from "../jobs/types";
import type { JobIntention } from "../profile/job-intention";
import { currentYearMonth } from "../resume/sections";
import type { ResumeContent, YearMonth } from "../resume/types";
import { canonicalSkill, containsWords, norm, words } from "./skills";

export type MatchProfile = {
  skills: string[]; // normalised CV skill names
  role: string; // jobIntention.expectedRole
  city: string; // jobIntention.city
  degreeRank: number | null; // highest finished degree, 1–5
  workMonths: number; // merged work-history months
};

export type MatchJob = {
  title: string;
  titleEn: string | null;
  city: string;
  workType: WorkType;
  educationLevels: EducationLevel[];
  experienceMinYears: number | null;
  skills: string[];
};

export type MatchReason =
  | "matchesYourSkills"
  | "matchesYourDesiredRole"
  | "matchesYourPreferredCity"
  | "yourEducationMeetsTheRequirement"
  | "yourExperienceMeetsTheRequirement";

export type MatchGap =
  | {
      key: "youHaveCoveredOfTotalRequiredSkills";
      vars: { covered: number; total: number };
    }
  | { key: "locatedInCity"; vars: { city: string } }
  | { key: "requiresLevelOrHigher"; vars: { level: EducationLevel } }
  | { key: "requiresAtLeastYearsYearsOfExperience"; vars: { years: number } };

export type Match = {
  score: number;
  reasons: MatchReason[];
  gap: MatchGap | null;
};

export const MATCH_THRESHOLD = 50;

/** Criteria in priority order; ROC weights follow this order, and it breaks ties between reasons. */
export const CRITERIA = [
  "skills",
  "role",
  "city",
  "education",
  "experience",
] as const;
export type Criterion = (typeof CRITERIA)[number];
export type Weights = Record<Criterion, number>;

/** Rank Order Centroid: w_k = (1/n) Σ_{i=k..n} 1/i for the criterion at rank k. */
export function rocWeights(order: readonly Criterion[] = CRITERIA): Weights {
  const n = order.length;
  const w = {} as Weights;
  order.forEach((c, k) => {
    let sum = 0;
    for (let i = k + 1; i <= n; i++) sum += 1 / i;
    w[c] = sum / n;
  });
  return w;
}

export const ROC_WEIGHTS = rocWeights();

/** Profile Matching GAP table (0→5, −1→4 … −4→1). Over-qualified (GAP > 0) counts as GAP 0, so it never lowers the score. */
const gapValue = (gap: number) => 5 + Math.max(-4, Math.min(0, gap));

// CV DEGREES use the same names, so one map ranks both lists.
export const RANK: Record<EducationLevel, number> = {
  highSchool: 1,
  vocationalHighSchool: 1,
  generalDiploma: 2,
  diploma: 2,
  appliedBachelorSDegree: 3,
  bachelorSDegree: 3,
  masterSDegree: 4,
  doctorate: 5,
};

export const skillCovered = (cv: string[], wanted: string) => {
  const w = words(wanted);
  return cv.some((s) => {
    const c = words(s);
    return containsWords(w, c) || containsWords(c, w);
  });
};

const roleMatches = (role: string, titles: (string | null)[]) => {
  const want = words(role).filter((w) => w.length >= 3);
  if (!want.length) return false;
  const have = new Set(titles.flatMap((t) => (t ? words(t) : [])));
  return want.every((w) => have.has(w));
};

const toMonths = (ym: YearMonth) => {
  const [y, m] = ym.split("-").map(Number);
  return y * 12 + m - 1;
};

/** Months covered by the periods, inclusive, with overlaps merged. */
function mergedMonths(
  periods: { start: YearMonth; end: YearMonth | null }[],
  today: YearMonth,
) {
  const spans = periods
    .map((p) => [toMonths(p.start), toMonths(p.end ?? today)] as const)
    .filter(([a, b]) => a <= b)
    .sort((x, y) => x[0] - y[0]);
  let total = 0;
  let last = -Infinity;
  for (const [a, b] of spans) {
    const from = Math.max(a, last + 1);
    if (b >= from) total += b - from + 1;
    last = Math.max(last, b);
  }
  return total;
}

export function toMatchProfile(
  content: ResumeContent,
  intention: JobIntention | null,
  today: YearMonth = currentYearMonth(),
): MatchProfile | null {
  const skills = content.professionalSkills.entries.map((s) =>
    canonicalSkill(s.name),
  );
  if (!intention || !skills.length) return null;
  const ranks = content.education.entries
    .filter((e) => e.end !== null)
    .map((e) => RANK[e.degree]);
  return {
    skills,
    role: intention.expectedRole,
    city: intention.city,
    degreeRank: ranks.length ? Math.max(...ranks) : null,
    workMonths: mergedMonths(content.workHistory.entries, today),
  };
}

type Factor = {
  name: Criterion;
  asked: boolean;
  actual: number;
  target: number;
  reason: MatchReason;
  gap: MatchGap | null;
};

/** ROC-weighted Profile Matching score of one job for one CV, 0–100. */
export function matchJob(
  profile: MatchProfile,
  job: MatchJob,
  weights: Weights = ROC_WEIGHTS,
): Match {
  const covered = job.skills.filter((s) =>
    skillCovered(profile.skills, s),
  ).length;
  const share = job.skills.length ? covered / job.skills.length : 0;
  const minLevel = job.educationLevels.reduce<EducationLevel | null>(
    (lo, l) => (lo === null || RANK[l] < RANK[lo] ? l : lo),
    null,
  );
  const remote = job.workType === "remote";
  const minYears = job.experienceMinYears ?? 0;
  const roleMet = roleMatches(profile.role, [job.title, job.titleEn]);
  const cityMet =
    remote || norm(bareCity(profile.city)) === norm(bareCity(job.city));

  // Actual vs target on a 1–5 scale; education and experience use their own units.
  const factors: Factor[] = [
    {
      name: "skills",
      asked: true, // no skill data rates lowest, so such jobs never outrank real matches
      actual: Math.round(1 + 4 * share),
      target: 5,
      reason: "matchesYourSkills",
      gap: job.skills.length
        ? {
            key: "youHaveCoveredOfTotalRequiredSkills",
            vars: { covered, total: job.skills.length },
          }
        : null,
    },
    {
      name: "role",
      asked: true,
      actual: roleMet ? 5 : 1,
      target: 5,
      reason: "matchesYourDesiredRole",
      gap: null, // "different role" is nothing the user can improve
    },
    {
      name: "city",
      asked: !remote,
      actual: cityMet ? 5 : 1,
      target: 5,
      reason: "matchesYourPreferredCity",
      gap: { key: "locatedInCity", vars: { city: job.city } },
    },
    {
      name: "education",
      asked: minLevel !== null,
      actual: profile.degreeRank ?? 0,
      target: minLevel ? RANK[minLevel] : 0,
      reason: "yourEducationMeetsTheRequirement",
      gap: minLevel && {
        key: "requiresLevelOrHigher",
        vars: { level: minLevel },
      },
    },
    {
      name: "experience",
      asked: minYears > 0,
      actual: Math.floor(profile.workMonths / 12),
      target: minYears,
      reason: "yourExperienceMeetsTheRequirement",
      gap: {
        key: "requiresAtLeastYearsYearsOfExperience",
        vars: { years: minYears },
      },
    },
  ];

  const rated = factors.map((f) => {
    const gap = f.asked ? f.actual - f.target : 0;
    return { ...f, met: gap >= 0, points: weights[f.name] * gapValue(gap) };
  });
  const max = rated.reduce((n, f) => n + weights[f.name] * 5, 0);
  const earned = rated.reduce((n, f) => n + f.points, 0);
  const asked = rated.filter((f) => f.asked);

  return {
    score: Math.round((earned / max) * 100),
    reasons: asked
      .filter((f) => f.met)
      .sort((a, b) => b.points - a.points)
      .slice(0, 2)
      .map((f) => f.reason),
    gap: asked.find((f) => !f.met && f.gap)?.gap ?? null,
  };
}
