import { bareCity } from "../data/regions";
import type { EducationLevel, WorkType } from "../jobs/types";
import type { JobIntention } from "../profile/job-intention";
import { currentYearMonth } from "../resume/sections";
import type { ResumeContent, YearMonth } from "../resume/types";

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

// Order breaks ties between reasons with equal points.
const WEIGHTS = {
  skills: 40,
  role: 20,
  city: 15,
  education: 15,
  experience: 10,
};

// CV DEGREES use the same names, so one map ranks both lists.
const RANK: Record<EducationLevel, number> = {
  highSchool: 1,
  vocationalHighSchool: 1,
  generalDiploma: 2,
  diploma: 2,
  appliedBachelorSDegree: 3,
  bachelorSDegree: 3,
  masterSDegree: 4,
  doctorate: 5,
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const words = (s: string) =>
  norm(s)
    .split(/[^\p{L}\p{N}+#]+/u)
    .filter(Boolean);

/** True when `part`'s words appear as a contiguous whole-word run in `whole`. */
function containsWords(whole: string[], part: string[]) {
  if (!part.length || part.length > whole.length) return false;
  return whole.some((_, i) => part.every((w, j) => whole[i + j] === w));
}

const skillCovered = (cv: string[], wanted: string) => {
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
  return want.filter((w) => have.has(w)).length * 2 >= want.length;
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
  const skills = content.professionalSkills.entries.map((s) => norm(s.name));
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
  name: keyof typeof WEIGHTS;
  asked: boolean;
  earned: number;
  met: boolean;
  reason: MatchReason;
  gap: MatchGap | null;
};

export function matchJob(profile: MatchProfile, job: MatchJob): Match {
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
  const eduMet =
    minLevel === null ||
    (profile.degreeRank !== null && profile.degreeRank >= RANK[minLevel]);
  const expMet = profile.workMonths >= minYears * 12;

  const factors: Factor[] = [
    {
      name: "skills",
      asked: job.skills.length > 0,
      earned: WEIGHTS.skills * share,
      met: share >= 0.5,
      reason: "matchesYourSkills",
      gap: {
        key: "youHaveCoveredOfTotalRequiredSkills",
        vars: { covered, total: job.skills.length },
      },
    },
    {
      name: "role",
      asked: true,
      earned: roleMet ? WEIGHTS.role : 0,
      met: roleMet,
      reason: "matchesYourDesiredRole",
      gap: null, // "different role" is nothing the user can improve
    },
    {
      name: "city",
      asked: !remote,
      earned: cityMet ? WEIGHTS.city : 0,
      met: cityMet,
      reason: "matchesYourPreferredCity",
      gap: { key: "locatedInCity", vars: { city: job.city } },
    },
    {
      name: "education",
      asked: minLevel !== null,
      earned: eduMet ? WEIGHTS.education : 0,
      met: eduMet,
      reason: "yourEducationMeetsTheRequirement",
      gap: minLevel && {
        key: "requiresLevelOrHigher",
        vars: { level: minLevel },
      },
    },
    {
      name: "experience",
      asked: minYears > 0,
      earned: expMet ? WEIGHTS.experience : 0,
      met: expMet,
      reason: "yourExperienceMeetsTheRequirement",
      gap: {
        key: "requiresAtLeastYearsYearsOfExperience",
        vars: { years: minYears },
      },
    },
  ];

  // Empty job skills mean "not filled in yet": score over the other 60 points.
  const scored = job.skills.length ? factors : factors.slice(1);
  const available = scored.reduce((n, f) => n + WEIGHTS[f.name], 0);
  const earned = scored.reduce((n, f) => n + f.earned, 0);
  const asked = factors.filter((f) => f.asked);

  return {
    score: Math.round((earned / available) * 100),
    reasons: asked
      .filter((f) => f.met)
      .sort((a, b) => b.earned - a.earned)
      .slice(0, 2)
      .map((f) => f.reason),
    gap: asked.find((f) => !f.met && f.gap)?.gap ?? null,
  };
}
