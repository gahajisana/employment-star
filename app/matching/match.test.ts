import { describe, expect, it } from "vitest";

import type { JobIntention } from "../profile/job-intention";
import { EMPTY_RESUME, type ResumeContent } from "../resume/types";
import {
  matchJob,
  rocWeights,
  toMatchProfile,
  type MatchJob,
  type MatchProfile,
} from "./match";

const profile = (o: Partial<MatchProfile> = {}): MatchProfile => ({
  skills: ["microsoft excel", "komunikasi"],
  role: "Staf Administrasi",
  city: "Bandung",
  degreeRank: 3,
  workMonths: 36,
  ...o,
});

const job = (o: Partial<MatchJob> = {}): MatchJob => ({
  title: "Staf Administrasi",
  titleEn: null,
  city: "Bandung",
  workType: "onSite",
  educationLevels: ["bachelorSDegree"],
  experienceMinYears: 2,
  skills: ["Microsoft Excel", "Komunikasi"],
  ...o,
});

describe("rocWeights", () => {
  it("follows the ROC formula and sums to 1", () => {
    const w = rocWeights();
    expect(Object.values(w).map((x) => +x.toFixed(4))).toEqual([
      0.4567, 0.2567, 0.1567, 0.09, 0.04,
    ]);
    expect(Object.values(w).reduce((a, b) => a + b)).toBeCloseTo(1);
  });
});

describe("matchJob", () => {
  it("full match", () => {
    expect(matchJob(profile(), job())).toEqual({
      score: 100,
      reasons: ["matchesYourSkills", "matchesYourDesiredRole"],
      gap: null,
    });
  });

  it("skills: whole-word containment", () => {
    expect(
      matchJob(
        profile({ skills: ["excel"] }),
        job({ skills: ["Microsoft Excel"] }),
      ).score,
    ).toBe(100);
    const none = matchJob(
      profile({ skills: ["c"] }),
      job({ skills: ["C++", "Communication"] }),
    );
    expect(none.score).toBe(63); // GAP −4 → 1
    expect(none.gap).toEqual({
      key: "youHaveCoveredOfTotalRequiredSkills",
      vars: { covered: 0, total: 2 },
    });
  });

  it("skills partial", () => {
    const m = matchJob(profile({ skills: ["microsoft excel"] }), job());
    expect(m.score).toBe(82); // 1 of 2 → actual 3, GAP −2 → 3
    expect(m.reasons).not.toContain("matchesYourSkills");
    expect(m.gap).toEqual({
      key: "youHaveCoveredOfTotalRequiredSkills",
      vars: { covered: 1, total: 2 },
    });
  });

  it("skills below half", () => {
    const m = matchJob(
      profile({ skills: ["microsoft excel"] }),
      job({ skills: ["Microsoft Excel", "Komunikasi", "SQL"] }),
    );
    expect(m.reasons).not.toContain("matchesYourSkills");
    expect(m.gap).toEqual({
      key: "youHaveCoveredOfTotalRequiredSkills",
      vars: { covered: 1, total: 3 },
    });
  });

  it("empty job skills rate lowest, without a gap", () => {
    const m = matchJob(profile(), job({ skills: [] }));
    expect(m.score).toBe(63);
    expect(m.gap).toBeNull();
    expect(
      matchJob(profile(), job({ skills: [], city: "Jakarta" })).score,
    ).toBe(51);
  });

  it("role", () => {
    expect(matchJob(profile({ role: "Admin Gudang" }), job()).score).toBe(79);
    const en = matchJob(
      profile({ role: "warehouse admin" }),
      job({ title: "Staf Gudang", titleEn: "Warehouse Admin" }),
    );
    expect(en.reasons).toContain("matchesYourDesiredRole");
    // "IT" (2 letters) is ignored; "support" alone carries the role.
    expect(
      matchJob(
        profile({ role: "IT Support" }),
        job({ title: "Support Teknis" }),
      ).reasons,
    ).toContain("matchesYourDesiredRole");
    // every wanted word must appear: a shared "Engineer" is not enough
    expect(
      matchJob(
        profile({ role: "Software Engineer" }),
        job({ title: "Tire R&D Engineer" }),
      ).reasons,
    ).not.toContain("matchesYourDesiredRole");
  });

  it("city", () => {
    expect(matchJob(profile({ city: "bandung " }), job()).score).toBe(100);
    // The profile picker stores "Kota Bandung"; postings say "Bandung".
    expect(matchJob(profile({ city: "Kota Bandung" }), job()).score).toBe(100);
    const remote = matchJob(
      profile(),
      job({ city: "Jakarta", workType: "remote" }),
    );
    expect(remote.score).toBe(100);
    expect(remote.reasons).not.toContain("matchesYourPreferredCity");
    const far = matchJob(profile(), job({ city: "Jakarta" }));
    expect(far.score).toBe(87);
    expect(far.gap).toEqual({
      key: "locatedInCity",
      vars: { city: "Jakarta" },
    });
  });

  it("education", () => {
    const low = matchJob(profile({ degreeRank: 2 }), job());
    expect(low.score).toBe(98); // GAP −1 → 4
    expect(low.gap).toEqual({
      key: "requiresLevelOrHigher",
      vars: { level: "bachelorSDegree" },
    });
    expect(
      matchJob(
        profile({ degreeRank: 2 }),
        job({ educationLevels: ["diploma", "bachelorSDegree"] }),
      ).gap,
    ).toBeNull();
    expect(matchJob(profile({ degreeRank: null }), job()).score).toBe(95); // GAP −3 → 2
    const none = matchJob(profile(), job({ educationLevels: [] }));
    expect(none.score).toBe(100);
    expect(none.reasons).not.toContain("yourEducationMeetsTheRequirement");
  });

  it("experience", () => {
    const m = matchJob(profile({ workMonths: 12 }), job());
    expect(m.score).toBe(99); // GAP −1 → 4
    expect(m.gap).toEqual({
      key: "requiresAtLeastYearsYearsOfExperience",
      vars: { years: 2 },
    });
    for (const min of [null, 0]) {
      const r = matchJob(
        profile({ workMonths: 0 }),
        job({ experienceMinYears: min }),
      );
      expect(r.score).toBe(100);
      expect(r.reasons).not.toContain("yourExperienceMeetsTheRequirement");
    }
  });

  it("nothing asked", () => {
    const open = job({
      skills: [],
      educationLevels: [],
      experienceMinYears: null,
      workType: "remote",
    });
    expect(matchJob(profile(), open)).toEqual({
      score: 63,
      reasons: ["matchesYourDesiredRole"],
      gap: null,
    });
    expect(matchJob(profile({ role: "Koki" }), open)).toEqual({
      score: 43,
      reasons: [],
      gap: null,
    });
  });

  it("over-qualified scores like an exact match", () => {
    const m = matchJob(profile({ degreeRank: 5, workMonths: 120 }), job());
    expect(m.score).toBe(100);
    expect(m.gap).toBeNull();
  });

  it("takes other weights", () => {
    const flat = {
      skills: 0.2,
      role: 0.2,
      city: 0.2,
      education: 0.2,
      experience: 0.2,
    };
    expect(matchJob(profile(), job({ city: "Jakarta" }), flat).score).toBe(84);
  });

  it("role never a gap", () => {
    expect(matchJob(profile({ role: "Koki" }), job()).gap).toBeNull();
  });
});

const intention: JobIntention = {
  expectedRole: "Staf Administrasi",
  salaryMin: null,
  salaryMax: null,
  province: "Jawa Barat",
  city: "Bandung",
  jobSeekingStatus: "activelyLooking" as JobIntention["jobSeekingStatus"],
};

const cv = (o: Partial<ResumeContent> = {}): ResumeContent => ({
  ...EMPTY_RESUME,
  professionalSkills: {
    entries: [{ name: "  Microsoft   EXCEL ", level: "advanced" }],
    none: false,
  },
  ...o,
});

const work = (start: string, end: string | null) => ({
  company: "PT A",
  position: "Staf",
  start,
  end,
  description: "",
});

const school = (degree: string, end: string | null) => ({
  institution: "Uni",
  degree,
  major: "",
  start: "2015-01",
  end,
});

describe("toMatchProfile", () => {
  it("needs a job intention and at least one skill", () => {
    expect(toMatchProfile(cv(), null)).toBeNull();
    expect(
      toMatchProfile(
        cv({ professionalSkills: { entries: [], none: true } }),
        intention,
      ),
    ).toBeNull();
  });

  it("normalises skills and copies role and city", () => {
    const p = toMatchProfile(cv(), intention, "2026-12");
    expect(p).toMatchObject({
      skills: ["excel"], // dictionary name
      role: "Staf Administrasi",
      city: "Bandung",
      degreeRank: null,
      workMonths: 0,
    });
  });

  it("degreeRank counts finished degrees only", () => {
    const edu = (entries: ReturnType<typeof school>[]) =>
      toMatchProfile(
        cv({
          education: { entries, none: false } as ResumeContent["education"],
        }),
        intention,
        "2026-12",
      )?.degreeRank;
    expect(edu([school("bachelorSDegree", null)])).toBeNull();
    expect(
      edu([school("highSchool", "2019-06"), school("bachelorSDegree", null)]),
    ).toBe(1);
    expect(edu([school("diploma", "2020-06")])).toBe(2);
  });

  it("workMonths merges overlaps, counts open end to today, skips internships", () => {
    const months = (o: Partial<ResumeContent>) =>
      toMatchProfile(cv(o), intention, "2026-12")?.workMonths;
    expect(
      months({
        workHistory: {
          entries: [work("2024-01", "2024-12"), work("2024-06", "2025-05")],
          none: false,
        },
      }),
    ).toBe(17);
    expect(
      months({
        workHistory: { entries: [work("2026-01", null)], none: false },
      }),
    ).toBe(12);
    expect(
      months({
        internshipExperience: {
          entries: [work("2020-01", "2022-12")],
          none: false,
        },
      }),
    ).toBe(0);
  });
});
