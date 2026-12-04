import { describe, expect, it } from "vitest";
import {
  APPLY_THRESHOLD,
  WEIGHTS,
  canApply,
  completeness,
  type CompletenessPart,
} from "./completeness";
import { EMPTY_RESUME, type ResumeContent } from "./types";
import type { JobIntention } from "../profile/job-intention";

const intention: JobIntention = {
  expectedRole: "Frontend Developer",
  salaryMin: null,
  salaryMax: null,
  province: "DKI Jakarta",
  city: "Jakarta Selatan",
  jobSeekingStatus: "lookingForAJob",
};
const list = <T>(...entries: T[]) => ({ entries, none: false });
const none = { entries: [], none: true };
const text = "A".repeat(30);
const job = {
  company: "Acme",
  position: "Engineer",
  start: "2024-07",
  end: null,
  description: "",
};

const fresh: ResumeContent = {
  ...EMPTY_RESUME,
  basicInformation: {
    fullName: "Nama Lengkap",
    whatsapp: "+6281234567890",
    province: "DKI Jakarta",
    city: "Jakarta Selatan",
    linkedinUrl: "",
  },
  education: list({
    institution: "Universitas Indonesia",
    degree: "bachelorSDegree",
    major: "Computer Science",
    start: "2020-09",
    end: "2024-06",
    gpa: 3.5,
  }),
  professionalSkills: list({ name: "React", level: "advanced" }),
  languageProficiency: list({ language: "English", level: "fluent" }),
  selfEvaluation: { text },
  workHistory: none,
  internshipExperience: none,
  projectExperience: none,
};

const full: ResumeContent = {
  ...fresh,
  workHistory: list(job),
  internshipExperience: list(job),
  projectExperience: list({
    name: "Portfolio",
    role: "Developer",
    start: "2024-01",
    end: null,
    description: "",
    link: "",
  }),
  certificates: list({ name: "AWS", issuer: "Amazon", issueDate: "2024-01" }),
  honoursAndAwards: list({ title: "Best", issuer: "UI", date: "2023-01" }),
  careerPlan: { targetRole: "Tech Lead", text },
};

describe("completeness", () => {
  it("weights sum to 100", () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("scores an empty CV 0, biggest gaps first", () => {
    const r = completeness(EMPTY_RESUME, null);
    expect(r.percent).toBe(0);
    expect(r.missing).toHaveLength(12);
    expect(r.missing[0]).toBe("basicInformation");
    expect(r.missing[1]).toBe("education");
  });

  it("scores a full CV 100 with nothing missing", () => {
    expect(completeness(full, intention)).toEqual({
      percent: 100,
      missing: [],
    });
  });

  it("counts none:true on workHistory but not on professionalSkills", () => {
    const base = { ...EMPTY_RESUME };
    expect(completeness({ ...base, workHistory: none }, null).percent).toBe(10);
    expect(
      completeness({ ...base, professionalSkills: none }, null).percent,
    ).toBe(0);
  });

  it("ignores a list whose only entry is invalid", () => {
    const bad = { ...EMPTY_RESUME, workHistory: list({ ...job, company: "" }) };
    expect(completeness(bad, null).percent).toBe(0);
  });

  it("keeps counting an entry dated in the future of today", () => {
    const c = {
      ...EMPTY_RESUME,
      workHistory: list({ ...job, start: "2999-01" }),
    };
    expect(completeness(c, null).percent).toBe(10);
  });

  it("scores a fresh graduate 88", () => {
    const r = completeness(fresh, intention);
    expect(r.percent).toBe(88);
    expect(r.missing satisfies CompletenessPart[]).toEqual([
      "certificates",
      "honoursAndAwards",
      "careerPlan",
    ]);
  });

  it("applies at 70", () => {
    expect(APPLY_THRESHOLD).toBe(70);
    expect(canApply(69)).toBe(false);
    expect(canApply(70)).toBe(true);
  });
});
