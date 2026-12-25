import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDb, type AppDb } from "@employment-star/db";
import { jobs } from "@employment-star/db/schema";
import { saveJobIntention, saveSection } from "../resume/resume.server";
import { createTestD1 } from "../test/d1";
import {
  applyForJob,
  getApplication,
  getApplicationState,
  countApplications,
  listApplications,
  updateApplicationStatus,
} from "./applications.server";
import { listMessages, markRead, unreadCounts } from "./messages.server";

let db: AppDb;
let d1: D1Database;

const seedJob = async (id: string, status: string | null = null) => {
  await d1
    .prepare(
      `INSERT INTO companies (id, name, industry, province, city, source_url, collected_on, collector)
       VALUES ('co-${id}', 'PT Acme', 'Tech', 'DKI Jakarta', 'Jakarta', 'https://x', '2026-01-01', 'seed')`,
    )
    .run();
  await d1
    .prepare(
      `INSERT INTO jobs (id, company_id, title_id, responsibilities_id, requirements_id,
         province, city, job_type, work_type, source_url, collected_on, collector, status)
       VALUES (?, 'co-${id}', 'Barista', 'Serve', 'Smile', 'DKI Jakarta', 'Jakarta',
         'fullTime', 'onSite', 'https://x', '2026-01-01', 'seed', ?)`,
    )
    .bind(id, status)
    .run();
};

const list = <T>(entry: T) => ({ entries: [entry], none: false });
const text = { text: "A".repeat(30) };
/** 76%: basic 15 + education 15 + intention 10 + skills 10 + work 10 + language 8 + self 8. */
const fillResumeToApplyThreshold = async (userId: string) => {
  await saveJobIntention(db, userId, {
    expectedRole: "Frontend Developer",
    salaryMin: null,
    salaryMax: null,
    province: "DKI Jakarta",
    city: "Jakarta Selatan",
    jobSeekingStatus: "lookingForAJob",
  });
  const steps: [string, unknown][] = [
    [
      "basicInformation",
      {
        fullName: "Nama Lengkap",
        whatsapp: "+6281234567890",
        province: "DKI Jakarta",
        city: "Jakarta Selatan",
        linkedinUrl: "",
      },
    ],
    [
      "education",
      list({
        institution: "Universitas Indonesia",
        degree: "bachelorSDegree",
        major: "CS",
        start: "2020-09",
        end: "2024-06",
        gpa: 3.5,
      }),
    ],
    ["professionalSkills", list({ name: "React", level: "advanced" })],
    [
      "workHistory",
      list({
        company: "Acme",
        position: "Engineer",
        start: "2024-07",
        end: null,
        description: "",
      }),
    ],
    ["languageProficiency", list({ language: "English", level: "fluent" })],
    ["selfEvaluation", text],
  ];
  let version = 0;
  for (const [section, data] of steps) {
    const r = await saveSection(db, userId, section as never, data, version);
    if (!r.ok) throw new Error(`seed failed: ${section}`);
    version = r.version;
  }
};

beforeEach(async () => {
  d1 = createTestD1();
  db = createDb(d1);
  await d1
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES ('A', 'en', 1, 1)",
    )
    .run();
  await seedJob("J1");
});

describe("applyForJob", () => {
  it("blocks below the 70% gate with the missing sections", async () => {
    const r = await applyForJob(db, "A", "J1");
    expect(r).toMatchObject({ ok: false, code: "resume_incomplete" });
    if (r.ok || r.code !== "resume_incomplete") return;
    expect(r.percent).toBeLessThan(70);
    expect(r.missing).toContain("basicInformation");
    expect(await getApplication(db, "A", "J1")).toBeNull();
  });

  it("applies at 70%+, snapshots the résumé version, and writes a message", async () => {
    await fillResumeToApplyThreshold("A");
    const r = await applyForJob(db, "A", "J1", "Saya tertarik.");
    expect(r).toMatchObject({ ok: true, created: true });
    if (!r.ok) return;
    expect(r.application.status).toBe("delivered");
    expect(r.application.resumeVersionId).toBeTruthy();
    expect(r.application.messageToEmployer).toBe("Saya tertarik.");

    const inbox = await listMessages(db, "A", "application_progress");
    expect(inbox.items).toHaveLength(1);
    expect(
      inbox.items[0].payload as { status: string; job: string },
    ).toMatchObject({
      status: "delivered",
      job: "Barista",
    });
  });

  it("is idempotent on duplicates and returns the original application", async () => {
    await fillResumeToApplyThreshold("A");
    const first = await applyForJob(db, "A", "J1");
    const second = await applyForJob(db, "A", "J1");
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.created).toBe(false);
    expect(second.application.id).toBe(first.application.id);
    expect(
      (await listMessages(db, "A", "application_progress")).items,
    ).toHaveLength(1);
  });

  it("treats an employer's draft as a missing job", async () => {
    await fillResumeToApplyThreshold("A");
    await seedJob("J3", "draft");
    expect(await applyForJob(db, "A", "J3")).toMatchObject({
      ok: false,
      code: "job_not_found",
    });
    expect(await getApplicationState(db, "A", "J3")).toMatchObject({
      jobOpen: false,
    });
  });

  it("rejects closed and missing jobs", async () => {
    await fillResumeToApplyThreshold("A");
    await seedJob("J2", "closed");
    expect(await applyForJob(db, "A", "J2")).toMatchObject({
      ok: false,
      code: "job_closed",
    });
    await seedJob("J3", "open");
    await db
      .update(jobs)
      .set({ deadline: "2020-01-01" })
      .where(eq(jobs.id, "J3"));
    expect(await applyForJob(db, "A", "J3")).toMatchObject({
      ok: false,
      code: "job_closed",
    });
    expect(await applyForJob(db, "A", "nope")).toMatchObject({
      ok: false,
      code: "job_not_found",
    });
  });

  it("rejects an employer message over 500 chars before any other work", async () => {
    const r = await applyForJob(db, "A", "J1", "x".repeat(501));
    expect(r).toMatchObject({ ok: false, code: "message_too_long" });
  });
});

describe("listApplications", () => {
  it("lists newest first with job/company, filters by status, and paginates", async () => {
    await fillResumeToApplyThreshold("A");
    for (let i = 0; i < 12; i++) {
      await seedJob(`J${i + 10}`);
      const r = await applyForJob(db, "A", `J${i + 10}`);
      if (!r.ok) throw new Error("seed apply failed");
    }
    const page1 = await listApplications(db, "A");
    expect(page1.items).toHaveLength(10);
    expect(page1.nextCursor).toBeTruthy();
    expect(page1.items[0].job.company).toBe("PT Acme");
    expect(page1.items[0].job.title).toBe("Barista");

    const page2 = await listApplications(db, "A", {
      cursor: page1.nextCursor!,
    });
    expect(page2.items).toHaveLength(2);
    expect(page2.nextCursor).toBeNull();

    const filtered = await listApplications(db, "A", { status: "pending" });
    expect(filtered.items).toHaveLength(0);

    await updateApplicationStatus(db, page1.items[0].id, "pending");
    expect(await countApplications(db, "A")).toEqual({
      delivered: 11,
      pending: 1,
    });
    expect(await countApplications(db, "B")).toEqual({});
  });
});

describe("updateApplicationStatus", () => {
  it("is the only status path and leaves a message trace", async () => {
    await fillResumeToApplyThreshold("A");
    const applied = await applyForJob(db, "A", "J1");
    if (!applied.ok) throw new Error("apply failed");

    // Give the two persisted events distinct timestamps so the order doesn't
    // depend on the random tie-breaker ID when SQLite is fast.
    const firstEvent = (await listMessages(db, "A", "application_progress"))
      .items[0];
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(firstEvent.createdAt.getTime() + 1);
    const updated = await updateApplicationStatus(
      db,
      applied.application.id,
      "interview_invited",
    ).finally(() => vi.useRealTimers());
    expect(updated?.status).toBe("interview_invited");
    expect(updated?.updatedAt.getTime()).toBeGreaterThanOrEqual(
      applied.application.updatedAt.getTime(),
    );

    const inbox = await listMessages(db, "A", "application_progress");
    expect(
      inbox.items.map((m) => (m.payload as { status: string }).status),
    ).toEqual(["interview_invited", "delivered"]);
    expect(await updateApplicationStatus(db, "missing", "pending")).toBeNull();
  });
});

describe("messages", () => {
  it("counts unread per tab and marks read", async () => {
    await fillResumeToApplyThreshold("A");
    const applied = await applyForJob(db, "A", "J1");
    if (!applied.ok) throw new Error("apply failed");

    let counts = await unreadCounts(db, "A");
    expect(counts).toEqual({
      application_progress: 1,
      interview: 0,
      system: 0,
    });

    const inbox = await listMessages(db, "A", "application_progress");
    await markRead(db, "A", inbox.items[0].id);
    counts = await unreadCounts(db, "A");
    expect(counts.application_progress).toBe(0);
    expect(
      (await listMessages(db, "A", "application_progress")).items[0].readAt,
    ).not.toBeNull();
  });
});

describe("getApplicationState", () => {
  it("combines job, duplicate, and gate state for the pre-check screen", async () => {
    await fillResumeToApplyThreshold("A");
    let state = await getApplicationState(db, "A", "J1");
    expect(state).toMatchObject({
      jobOpen: true,
      existing: null,
      canApply: true,
    });
    expect(state.percent).toBeGreaterThanOrEqual(70);

    await applyForJob(db, "A", "J1");
    state = await getApplicationState(db, "A", "J1");
    expect(state.existing?.status).toBe("delivered");
  });
});
