import { bareCity } from "../data/regions";
import type { EducationLevel, WorkType } from "../jobs/types";
import type { JobIntention } from "../profile/job-intention";
import { currentYearMonth } from "../resume/sections";
import type { ResumeContent, YearMonth } from "../resume/types";
import {
  canonicalSkill,
  containsWords,
  GENERAL_SKILLS,
  isKnownSkill,
  norm,
  words,
} from "./skills";

export type MatchProfile = {
  skills: string[]; // normalised CV skills, languages and valid certificates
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
  skills: string[][]; // one entry per requirement; any skill inside it is enough
};

export type MatchReason =
  | "matchesYourSkills"
  | "matchesYourDesiredRole"
  | "matchesYourPreferredCity"
  | "yourEducationMeetsTheRequirement"
  | "yourExperienceMeetsTheRequirement";

/** Nothing to meet: the job does not ask for it. */
export type MatchOpen =
  "remoteFromAnyCity" | "noEducationRequirement" | "noWorkExperienceNeeded";

export type MatchGap =
  | {
      key: "youHaveCoveredOfTotalRequiredSkills";
      vars: { covered: number; total: number };
    }
  | { key: "differentFromYourDesiredRole"; vars?: undefined }
  | { key: "locatedInCity"; vars: { city: string } }
  | { key: "requiresLevelOrHigher"; vars: { level: EducationLevel } }
  | { key: "requiresAtLeastYearsYearsOfExperience"; vars: { years: number } };

/** One line of the match box. `met` is null when the job gives nothing to compare. */
export type MatchCheck = { criterion: Criterion } & (
  | { met: true; key: MatchReason | MatchOpen }
  | ({ met: false } & MatchGap)
  | { met: null; key: "noSpecificSkillsListed" }
);

export type Match = {
  score: number;
  reasons: MatchReason[]; // the two strongest, for the job cards
  checks: MatchCheck[]; // all five criteria, in priority order
};

export const MATCH_THRESHOLD = 50;

/**
 * Criteria in priority order; ROC weights follow this order, and it breaks ties between reasons.
 * Role is first: it is the job the user says they want.
 * Education is low on purpose: nearly every job asks for a bachelor's degree, so it separates little.
 */
export const CRITERIA = [
  "role",
  "skills",
  "experience",
  "education",
  "city",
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

/** "Advanced Excel" covers "Excel". "React" does not cover "React Native": both are known skills. */
export const skillCovered = (cv: string[], wanted: string) => {
  const w = words(canonicalSkill(wanted));
  return cv.some((s) => {
    const c = words(canonicalSkill(s));
    return (
      containsWords(c, w) ||
      (containsWords(w, c) && !(isKnownSkill(s) && isKnownSkill(wanted)))
    );
  });
};

/** Words of a job title, with the common spellings of the same role made equal. */
const roleWords = (title: string) =>
  words(
    norm(title)
      // alone, these mean software; other engineers do not call themselves that
      .replace(/^(developer|programmer)$/, "software engineer")
      .replace(/\b(front|back)[\s-]end\b/g, "$1end")
      .replace(/\bfullstack\b/g, "full stack")
      .replace(/\bcyber[\s-]security\b/g, "cybersecurity")
      .replace(/\b(developer|programmer)\b/g, "engineer"),
  ).filter((w) => w !== "it"); // "IT Support" and "Support Teknis" are the same role

const roleMatches = (role: string, titles: (string | null)[]) => {
  const want = roleWords(role);
  if (!want.length) return false;
  const have = new Set(titles.flatMap((t) => (t ? roleWords(t) : [])));
  return want.every((w) => have.has(w));
};

/**
 * Worth recommending: the role fits, or the CV has a skill specific to the job.
 * "Fluent in English" alone says nothing about whether the job suits the user.
 */
export function isRelevant(profile: MatchProfile, job: MatchJob) {
  return (
    roleMatches(profile.role, [job.title, job.titleEn]) ||
    job.skills
      .flat()
      .some((s) => !GENERAL_SKILLS.has(s) && skillCovered(profile.skills, s))
  );
}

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
  if (!intention || !content.professionalSkills.entries.length) return null;
  // Jobs ask for languages and licences in the same text as skills.
  const skills = [
    ...content.professionalSkills.entries.map((s) => s.name),
    ...content.languageProficiency.entries
      .filter((l) => l.level !== "basic")
      .map((l) => l.language),
    ...content.certificates.entries
      .filter((c) => !c.expiryDate || c.expiryDate >= today)
      .map((c) => c.name),
  ].map(canonicalSkill);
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
  open: MatchOpen | null; // shown when the job does not ask for it
  gap: MatchGap | null;
};

/** ROC-weighted Profile Matching score of one job for one CV, 0–100. */
export function matchJob(
  profile: MatchProfile,
  job: MatchJob,
  weights: Weights = ROC_WEIGHTS,
): Match {
  const covered = job.skills.filter((anyOf) =>
    anyOf.some((s) => skillCovered(profile.skills, s)),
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
      // 5 only when nothing is missing: 7 of 8 skills is not a full match
      actual: share === 1 ? 5 : Math.min(4, Math.round(1 + 4 * share)),
      target: 5,
      reason: "matchesYourSkills",
      open: null,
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
      open: null,
      gap: { key: "differentFromYourDesiredRole" },
    },
    {
      name: "city",
      asked: !remote,
      actual: cityMet ? 5 : 1,
      target: 5,
      reason: "matchesYourPreferredCity",
      open: "remoteFromAnyCity",
      gap: { key: "locatedInCity", vars: { city: job.city } },
    },
    {
      name: "education",
      asked: minLevel !== null,
      actual: profile.degreeRank ?? 0,
      target: minLevel ? RANK[minLevel] : 0,
      reason: "yourEducationMeetsTheRequirement",
      open: "noEducationRequirement",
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
      open: "noWorkExperienceNeeded",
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
    checks: CRITERIA.map((criterion): MatchCheck => {
      const f = rated.find((r) => r.name === criterion)!;
      if (!f.asked && f.open) return { criterion, met: true, key: f.open };
      if (f.met) return { criterion, met: true, key: f.reason };
      if (f.gap) return { criterion, met: false, ...f.gap };
      return { criterion, met: null, key: "noSpecificSkillsListed" };
    }),
  };
}
