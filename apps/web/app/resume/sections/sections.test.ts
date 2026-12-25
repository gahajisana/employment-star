import { describe, expect, it } from "vitest";
import { isSectionId, validateSection } from ".";

const TODAY = "2026-12";
const check = (
  section: Parameters<typeof validateSection>[0],
  input: unknown,
) => validateSection(section, input, TODAY);

const edu = {
  institution: "Universitas Indonesia",
  degree: "bachelorSDegree",
  major: "Computer Science",
  start: "2020-09",
  end: "2024-06",
  gpa: 3.5,
};
const job = {
  company: "Acme",
  position: "Engineer",
  start: "2024-07",
  end: null,
  description: "",
};
const skill = { name: "React", level: "advanced" };

describe("education", () => {
  it("accepts a valid entry", () => {
    expect(check("education", { entries: [edu] })).toEqual({
      ok: true,
      value: { entries: [edu], none: false },
    });
  });

  it("accepts end null (still studying)", () => {
    expect(check("education", { entries: [{ ...edu, end: null }] }).ok).toBe(
      true,
    );
  });

  it("rejects an end before the start", () => {
    const r = check("education", {
      entries: [{ ...edu, start: "2025-09", end: "2024-06" }],
    });
    expect(r.ok === false && r.errors.entries?.[0].end.key).toBe(
      "endDateMustBeAfterStartDate",
    );
  });

  it("rejects a GPA above 4", () => {
    const r = check("education", { entries: [{ ...edu, gpa: 4.5 }] });
    expect(r.ok === false && r.errors.entries?.[0].gpa).toBeDefined();
  });

  it("takes a numeric GPA string but not values Number() would coerce", () => {
    const r = check("education", { entries: [{ ...edu, gpa: "3.25" }] });
    expect(r).toMatchObject({ ok: true, value: { entries: [{ gpa: 3.25 }] } });
    for (const gpa of [true, " ", "0x3", "1e0"]) {
      const bad = check("education", { entries: [{ ...edu, gpa }] });
      expect(bad.ok === false && bad.errors.entries?.[0].gpa).toBeDefined();
    }
  });

  it("rejects more than 5 entries", () => {
    const r = check("education", { entries: Array(6).fill(edu) });
    expect(r.ok === false && r.errors.form).toEqual({
      key: "maximumMaxEntries",
      vars: { max: 5 },
    });
  });

  it("allows an expected graduation in the future", () => {
    expect(
      check("education", { entries: [{ ...edu, end: "2027-06" }] }).ok,
    ).toBe(true);
  });

  it("flags every required field of a blank entry", () => {
    const r = check("education", { entries: [{}] });
    expect(r.ok === false && Object.keys(r.errors.entries![0]).sort()).toEqual([
      "degree",
      "institution",
      "major",
      "start",
    ]);
  });
});

describe("workHistory", () => {
  it("rejects a start in the future", () => {
    const r = check("workHistory", {
      entries: [{ ...job, start: "2027-01" }],
    });
    expect(r.ok === false && r.errors.entries?.[0].start.key).toBe(
      "dateCannotBeInTheFuture",
    );
  });

  it("accepts none with no entries", () => {
    expect(check("workHistory", { entries: [], none: true })).toEqual({
      ok: true,
      value: { entries: [], none: true },
    });
  });

  it("rejects none together with entries", () => {
    const r = check("workHistory", { entries: [job], none: true });
    expect(r.ok === false && r.errors.form?.key).toBe(
      "chooseIDonTHaveAnyYetOrAddEntriesNotBoth",
    );
  });

  it("rejects input that is not an object", () => {
    const r = check("workHistory", "nope");
    expect(r.ok === false && r.errors.form?.key).toBe("somethingWentWrong");
  });
});

describe("professionalSkills", () => {
  it("rejects case-insensitive duplicates", () => {
    const r = check("professionalSkills", {
      entries: [skill, { ...skill, name: " react " }],
    });
    expect(r.ok === false && r.errors.entries?.[1].name.key).toBe(
      "thisEntryAlreadyExists",
    );
  });

  it("does not allow none", () => {
    const r = check("professionalSkills", { entries: [], none: true });
    expect(r.ok === false && r.errors.form).toBeDefined();
  });
});

describe("other list sections", () => {
  it("accepts valid project, language, certificate and honour entries", () => {
    expect(
      check("projectExperience", {
        entries: [
          {
            name: "Shop",
            role: "Lead",
            start: "2024-01",
            end: "2024-05",
            description: "x",
            link: "https://example.com",
          },
        ],
      }).ok,
    ).toBe(true);
    expect(
      check("languageProficiency", {
        entries: [{ language: "English", level: "fluent" }],
      }).ok,
    ).toBe(true);
    expect(
      check("certificates", {
        entries: [{ name: "AWS", issuer: "Amazon", issueDate: "2025-01" }],
      }).ok,
    ).toBe(true);
    expect(
      check("honoursAndAwards", {
        entries: [{ title: "Best", issuer: "Campus", date: "2023-05" }],
      }).ok,
    ).toBe(true);
  });

  it("takes an optional certificate expiry, not before the issue date", () => {
    const cert = { name: "AWS", issuer: "Amazon", issueDate: "2025-01" };
    const run = (expiryDate?: unknown) =>
      check("certificates", { entries: [{ ...cert, expiryDate }] });
    for (const empty of [undefined, null, ""])
      expect(run(empty)).toMatchObject({
        ok: true,
        value: { entries: [{ expiryDate: null }] },
      });
    expect(run("2028-01")).toMatchObject({
      ok: true,
      value: { entries: [{ expiryDate: "2028-01" }] },
    });
    const r = run("2024-12");
    expect(r.ok === false && r.errors.entries?.[0].expiryDate.key).toBe(
      "validUntilMustBeAfterIssueDate",
    );
  });

  it("rejects a bad project link", () => {
    const r = check("projectExperience", {
      entries: [
        { name: "Shop", role: "Lead", start: "2024-01", link: "ftp://x" },
      ],
    });
    expect(r.ok === false && r.errors.entries?.[0].link.key).toBe(
      "pleaseEnterAValidUrl",
    );
  });
});

describe("selfEvaluation", () => {
  it("rejects 19 characters", () => {
    const r = check("selfEvaluation", { text: "a".repeat(19) });
    expect(r.ok === false && r.errors.fields?.text).toEqual({
      key: "useMinToMaxCharacters",
      vars: { min: 20, max: 1000 },
    });
  });

  it("accepts 20 characters after trim", () => {
    expect(check("selfEvaluation", { text: ` ${"a".repeat(20)} ` })).toEqual({
      ok: true,
      value: { text: "a".repeat(20) },
    });
  });
});

describe("careerPlan", () => {
  it("validates target role and text", () => {
    const r = check("careerPlan", { targetRole: "", text: "short" });
    expect(r.ok === false && Object.keys(r.errors.fields!).sort()).toEqual([
      "targetRole",
      "text",
    ]);
  });
});

describe("basicInformation", () => {
  it("delegates to validateBasicInfo and collapses spaces", () => {
    const r = check("basicInformation", {
      fullName: "Ma’ruf  Amin ",
      whatsapp: "081234567890",
      province: "DKI Jakarta",
      city: "Jakarta Selatan",
    });
    expect(r.ok && (r.value as { fullName: string }).fullName).toBe(
      "Ma'ruf Amin",
    );
  });
});

describe("isSectionId", () => {
  it("knows sections", () => {
    expect(isSectionId("education")).toBe(true);
    expect(isSectionId("photo")).toBe(false);
  });
});
