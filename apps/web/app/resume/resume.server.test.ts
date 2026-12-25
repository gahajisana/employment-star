import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type AppDb } from "@employment-star/db";
import { resumeVersions } from "@employment-star/db/schema";
import { createTestD1 } from "../test/d1";
import {
  getApplyCheck,
  getResume,
  getVersion,
  listVersions,
  restoreVersion,
  saveJobIntention,
  saveSection,
} from "./resume.server";

const edu = (major: string) => ({
  entries: [
    {
      institution: "Universitas Indonesia",
      degree: "bachelorSDegree",
      major,
      start: "2020-09",
      end: "2024-06",
      gpa: 3.5,
    },
  ],
  none: false,
});
const skills = { entries: [{ name: "React", level: "advanced" }], none: false };
const languages = {
  entries: [{ language: "English", level: "fluent" }],
  none: false,
};
const none = { entries: [], none: true };
const basic = {
  fullName: "Nama Lengkap",
  whatsapp: "+6281234567890",
  province: "DKI Jakarta",
  city: "Jakarta Selatan",
  linkedinUrl: "",
};
const text = { text: "A".repeat(30) };
const intention = {
  expectedRole: "Frontend Developer",
  salaryMin: null,
  salaryMax: null,
  province: "DKI Jakarta",
  city: "Jakarta Selatan",
  jobSeekingStatus: "lookingForAJob",
};

let db: AppDb;
let d1: D1Database;
beforeEach(async () => {
  d1 = createTestD1();
  db = createDb(d1);
  for (const id of ["A", "B"])
    await d1
      .prepare(
        "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES (?, 'en', 1, 1)",
      )
      .bind(id)
      .run();
});

const count = async (userId = "A") =>
  (await listVersions(db, userId, 100)).length;

describe("saveSection", () => {
  it("starts empty, then versions each change", async () => {
    const empty = await getResume(db, "A");
    expect(empty.version).toBe(0);
    expect(empty.updatedAt).toBeNull();
    expect((await getApplyCheck(db, "A")).percent).toBe(0);

    expect(await saveSection(db, "A", "education", edu("CS"), 0)).toMatchObject(
      {
        ok: true,
        version: 1,
        changed: true,
      },
    );
    expect(
      await saveSection(db, "A", "education", edu("Math"), 1),
    ).toMatchObject({ ok: true, version: 2 });
    expect((await listVersions(db, "A")).map((v) => v.number)).toEqual([2, 1]);
  });

  it("does nothing when the value is identical", async () => {
    await saveSection(db, "A", "education", edu("CS"), 0);
    await saveSection(db, "A", "education", edu("Math"), 1);
    const r = await saveSection(db, "A", "education", edu("Math"), 2);
    expect(r).toMatchObject({ ok: true, version: 2, changed: false });
    expect(await count()).toBe(2);
  });

  it("rejects a stale base without writing", async () => {
    await saveSection(db, "A", "education", edu("CS"), 0);
    await saveSection(db, "A", "education", edu("Math"), 1);
    expect(await saveSection(db, "A", "education", edu("Law"), 1)).toEqual({
      ok: false,
      status: 409,
    });
    expect((await getResume(db, "A")).version).toBe(2);
    expect(await count()).toBe(2);
  });

  it("rejects invalid input without writing", async () => {
    const r = await saveSection(
      db,
      "A",
      "education",
      { entries: [{}], none: false },
      0,
    );
    expect(r).toMatchObject({ ok: false, status: 400 });
    expect(await count()).toBe(0);
  });

  it("clears an object section", async () => {
    await saveSection(db, "A", "selfEvaluation", text, 0);
    const r = await saveSection(db, "A", "selfEvaluation", null, 1);
    expect(r).toMatchObject({ ok: true, version: 2 });
    expect((await getResume(db, "A")).content.selfEvaluation).toBeNull();
    expect((await listVersions(db, "A"))[0].change).toEqual({
      kind: "section",
      section: "selfEvaluation",
      cleared: true,
    });
  });

  it("rejects null for a list section", async () => {
    expect(await saveSection(db, "A", "education", null, 0)).toEqual({
      ok: false,
      status: 400,
      errors: { form: { key: "somethingWentWrong" } },
    });
  });

  it("flags an emptied list as cleared", async () => {
    await saveSection(db, "A", "education", edu("CS"), 0);
    await saveSection(db, "A", "education", { entries: [], none: false }, 1);
    expect((await listVersions(db, "A"))[0].change).toMatchObject({
      cleared: true,
    });
  });

  it("lets only one of two same-base saves win", async () => {
    const [x, y] = await Promise.all([
      saveSection(db, "A", "education", edu("CS"), 0),
      saveSection(db, "A", "education", edu("Math"), 0),
    ]);
    expect([x.ok, y.ok].sort()).toEqual([false, true]);
    expect([x, y].find((r) => !r.ok)).toEqual({ ok: false, status: 409 });
    expect(await db.select().from(resumeVersions)).toHaveLength(1);
    expect((await getResume(db, "A")).version).toBe(1);
  });

  it("answers 409 when the unique version insert loses a race", async () => {
    // Version 1 already exists while the resume row still says version 0.
    await db.insert(resumeVersions).values({
      id: "raced",
      userId: "A",
      number: 1,
      content: "{}",
      completeness: 0,
      change: JSON.stringify({ kind: "restore", from: 1 }),
      createdAt: new Date(),
    });
    expect(await saveSection(db, "A", "education", edu("CS"), 0)).toEqual({
      ok: false,
      status: 409,
    });
    expect((await getResume(db, "A")).version).toBe(0);
    expect((await d1.prepare("SELECT 1 FROM resumes").all()).results).toEqual(
      [],
    );
  });

  it("loads rows that lack a newer section and survives bad JSON", async () => {
    await d1
      .prepare(
        "INSERT INTO resumes (user_id, content, version, updated_at) VALUES ('A', '{\"selfEvaluation\":null}', 1, 1)",
      )
      .run();
    expect((await getResume(db, "A")).content.education).toEqual({
      entries: [],
      none: false,
    });
    await d1.prepare("UPDATE resumes SET content = 'oops'").run();
    expect((await getResume(db, "A")).content.basicInformation).toBeNull();
  });
});

describe("restoreVersion", () => {
  it("appends a new version with the old content", async () => {
    await saveSection(db, "A", "education", edu("CS"), 0);
    await saveSection(db, "A", "education", edu("Math"), 1);
    await saveSection(db, "A", "education", edu("Law"), 2);
    const v1 = await getVersion(db, "A", 1);
    const r = await restoreVersion(db, "A", 1, 3);
    expect(r).toMatchObject({ ok: true, version: 4 });
    expect((await getResume(db, "A")).content).toEqual(v1!.content);
    expect((await getVersion(db, "A", 3))!.content.education).toEqual(
      edu("Law"),
    );
    expect((await listVersions(db, "A"))[0].change).toEqual({
      kind: "restore",
      from: 1,
    });
  });

  it("is scoped to the owner", async () => {
    await saveSection(db, "A", "education", edu("CS"), 0);
    expect(await getVersion(db, "B", 1)).toBeNull();
    expect(await restoreVersion(db, "B", 1, 0)).toEqual({
      ok: false,
      status: 404,
    });
    expect(await getVersion(db, "A", 0)).toBeNull();
  });
});

describe("listVersions", () => {
  it("caps at 10, newest first", async () => {
    for (let i = 0; i < 12; i++)
      await saveSection(db, "A", "education", edu(`Major ${i}`), i);
    const list = await listVersions(db, "A");
    expect(list).toHaveLength(10);
    expect(list[0].number).toBe(12);
    expect(list[9].number).toBe(3);
  });
});

describe("saveJobIntention", () => {
  it("raises completeness by 10 and adds no version", async () => {
    await saveSection(db, "A", "education", edu("CS"), 0);
    const before = (await getApplyCheck(db, "A")).percent;
    const r = await saveJobIntention(db, "A", intention);
    expect(r).toMatchObject({ ok: true });
    expect((await getApplyCheck(db, "A")).percent).toBe(before + 10);
    expect(await count()).toBe(1);
    expect((await getResume(db, "A")).version).toBe(1);
  });

  it("works for a user with no resume row, and rejects bad input", async () => {
    expect(await saveJobIntention(db, "B", intention)).toMatchObject({
      ok: true,
    });
    expect((await getResume(db, "B")).jobIntention).toEqual(intention);
    expect(await saveJobIntention(db, "B", {})).toMatchObject({
      ok: false,
      status: 400,
    });
  });
});

describe("getApplyCheck", () => {
  it("gates at 70 and returns the latest version id", async () => {
    expect(await getApplyCheck(db, "A")).toMatchObject({
      canApply: false,
      versionId: null,
    });
    await saveSection(db, "A", "basicInformation", basic, 0);
    await saveSection(db, "A", "education", edu("CS"), 1);
    const low = await getApplyCheck(db, "A");
    expect(low).toMatchObject({ percent: 30, canApply: false });
    expect(low.versionId).not.toBeNull();

    await saveSection(db, "A", "professionalSkills", skills, 2);
    await saveSection(db, "A", "languageProficiency", languages, 3);
    await saveSection(db, "A", "selfEvaluation", text, 4);
    await saveSection(db, "A", "workHistory", none, 5);
    await saveSection(db, "A", "internshipExperience", none, 6);
    await saveSection(db, "A", "projectExperience", none, 7);
    const ok = await getApplyCheck(db, "A");
    expect(ok.canApply).toBe(true);
    const [latest] = await db
      .select()
      .from(resumeVersions)
      .orderBy(resumeVersions.number)
      .then((rows) => rows.filter((r) => r.number === 8));
    expect(ok.versionId).toBe(latest.id);
  });
});
