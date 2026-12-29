// The stored CV JSON, shared by the seeker CV pages and the employer résumé view.

export type BasicInfo = {
  fullName: string;
  /** Normalized to +62 followed by 9–12 digits. */
  whatsapp: string;
  province: string;
  city: string;
  /** "" when not given. */
  linkedinUrl: string;
};

/** Values are glossary keys, so the label is always `t(value)`. */
export const DEGREES = [
  "highSchool",
  "diploma",
  "appliedBachelorSDegree",
  "bachelorSDegree",
  "masterSDegree",
  "doctorate",
] as const;
export const SKILL_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export const LANGUAGE_LEVELS = [
  "basic",
  "conversational",
  "fluent",
  "native",
] as const;

/** "YYYY-MM" */
export type YearMonth = string;

export type EducationEntry = {
  institution: string;
  degree: (typeof DEGREES)[number];
  major: string;
  start: YearMonth;
  /** null = still studying */
  end: YearMonth | null;
  gpa: number | null;
};
export type ExperienceEntry = {
  company: string;
  position: string;
  start: YearMonth;
  /** null = current */
  end: YearMonth | null;
  description: string;
};
export type ProjectEntry = {
  name: string;
  role: string;
  start: YearMonth;
  end: YearMonth | null;
  description: string;
  link: string;
};
export type SkillEntry = {
  name: string;
  level: (typeof SKILL_LEVELS)[number];
};
export type LanguageEntry = {
  language: string;
  level: (typeof LANGUAGE_LEVELS)[number];
};
export type CertificateEntry = {
  name: string;
  issuer: string;
  issueDate: YearMonth;
  /** Missing in entries saved before this field existed. */
  expiryDate?: YearMonth | null;
};
export type HonourEntry = { title: string; issuer: string; date: YearMonth };

export type ListSection<T> = { entries: T[]; none: boolean };

export type ResumeContent = {
  basicInformation: BasicInfo | null;
  education: ListSection<EducationEntry>;
  workHistory: ListSection<ExperienceEntry>;
  internshipExperience: ListSection<ExperienceEntry>;
  projectExperience: ListSection<ProjectEntry>;
  professionalSkills: ListSection<SkillEntry>;
  languageProficiency: ListSection<LanguageEntry>;
  certificates: ListSection<CertificateEntry>;
  selfEvaluation: { text: string } | null;
  honoursAndAwards: ListSection<HonourEntry>;
  careerPlan: { targetRole: string; text: string } | null;
};

const emptyList = () => ({ entries: [], none: false });

export const EMPTY_RESUME: ResumeContent = {
  basicInformation: null,
  education: emptyList(),
  workHistory: emptyList(),
  internshipExperience: emptyList(),
  projectExperience: emptyList(),
  professionalSkills: emptyList(),
  languageProficiency: emptyList(),
  certificates: emptyList(),
  selfEvaluation: null,
  honoursAndAwards: emptyList(),
  careerPlan: null,
};

// Rows written before a section existed still load; bad JSON must not crash a read.
export function parseContent(json: string): ResumeContent {
  try {
    return { ...EMPTY_RESUME, ...JSON.parse(json) };
  } catch {
    return EMPTY_RESUME;
  }
}

const toMonths = (ym: YearMonth) => {
  const [y, m] = ym.split("-").map(Number);
  return y * 12 + m - 1;
};

/** Months covered by the periods, inclusive, with overlaps merged. */
export function mergedMonths(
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
