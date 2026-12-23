// Run from the repo root after npm run db:migrate:local:
// npx tsx scripts/mock-interview.ts
import { mkdir, rmdir } from "node:fs/promises";
import { and, eq, or, sql } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";

import {
  applyForJob,
  updateApplicationStatus,
} from "../app/applications/applications.server";
import {
  listApplicationMessages,
  markApplicationProgressRead,
  writeInterviewMessage,
} from "../app/applications/messages.server";
import { createDb, type AppDb } from "@employment-star/db";
import { upsertUserByEmail } from "@employment-star/db/repositories/auth.server";
import { companies, jobs, messages } from "@employment-star/db/schema";
import {
  getApplyCheck,
  getResume,
  saveJobIntention,
  saveSection,
} from "../app/resume/resume.server";
import type { SectionId } from "../app/resume/types";

const email = "interview-demo@example.com";
const companyId = "mock-interview-sagara";
const jobId = "mock-interview-analyst";
const region = { province: "DKI Jakarta", city: "Jakarta Selatan" };

async function prepareResume(db: AppDb, userId: string) {
  if ((await getApplyCheck(db, userId)).canApply) return;

  const intention = await saveJobIntention(db, userId, {
    ...region,
    expectedRole: "Junior Data Analyst",
    salaryMin: null,
    salaryMax: null,
    jobSeekingStatus: "lookingForAJob",
  });
  if (!intention.ok) throw new Error("Could not save the demo job intention");

  const list = <T>(entry: T) => ({ entries: [entry], none: false });
  const sections: [SectionId, unknown][] = [
    [
      "basicInformation",
      {
        ...region,
        fullName: "Rafi Demo",
        whatsapp: "+6281234500000",
        linkedinUrl: "",
      },
    ],
    [
      "education",
      list({
        institution: "Universitas Contoh",
        degree: "bachelorSDegree",
        major: "Statistics",
        start: "2020-09",
        end: "2024-06",
        gpa: 3.6,
      }),
    ],
    ["professionalSkills", list({ name: "SQL", level: "advanced" })],
    [
      "workHistory",
      list({
        company: "Contoh Analytics",
        position: "Data Assistant",
        start: "2024-07",
        end: null,
        description: "Prepared weekly reporting tables.",
      }),
    ],
    ["languageProficiency", list({ language: "English", level: "fluent" })],
    [
      "selfEvaluation",
      {
        text: "I enjoy turning messy datasets into clear and actionable reports.",
      },
    ],
  ];
  let { version } = await getResume(db, userId);
  for (const [section, value] of sections) {
    const saved = await saveSection(db, userId, section, value, version);
    if (!saved.ok)
      throw new Error(`Could not save demo résumé section: ${section}`);
    version = saved.version;
  }
}

async function seedInterview(db: AppDb) {
  const catalogSource = {
    ...region,
    sourceUrl: "https://example.com/",
    collectedOn: new Date().toISOString().slice(0, 10),
    collector: "local interview demo",
  };
  await db.batch([
    db
      .insert(companies)
      .values({
        ...catalogSource,
        id: companyId,
        name: "PT Sagara Data (Demo)",
        industry: "Technology",
      })
      .onConflictDoNothing(),
    db
      .insert(jobs)
      .values({
        ...catalogSource,
        id: jobId,
        companyId,
        titleId: "Analis Data Junior (Demo)",
        titleEn: "Junior Data Analyst (Demo)",
        responsibilitiesId: "Lowongan fiktif untuk menguji alur wawancara.",
        responsibilitiesEn: "Fictional listing for testing the interview flow.",
        requirementsId: "Pengetahuan dasar SQL.",
        requirementsEn: "Basic SQL knowledge.",
        status: "open",
        jobType: "fullTime",
        workType: "hybrid",
        skills: ["SQL"],
      })
      .onConflictDoNothing(),
  ]);

  const user = await upsertUserByEmail(db, email, "en", new Date());
  await prepareResume(db, user.id);
  const result = await applyForJob(
    db,
    user.id,
    jobId,
    "Demo application for the analyst role.",
  );
  if (!result.ok)
    throw new Error(`Could not submit the demo application: ${result.code}`);

  let application = result.application;
  const events = await listApplicationMessages(db, user.id, application.id);
  const progress = events.findLast(
    ({ type }) => type === "application_progress",
  );
  const progressStatus = (progress?.payload as { status?: unknown } | null)
    ?.status;
  if (
    application.status !== "interview_invited" ||
    progressStatus !== "interview_invited"
  ) {
    if (progress && application.status !== "interview_invited") {
      await markApplicationProgressRead(db, user.id, application.id, {
        date: progress.createdAt,
        id: progress.id,
      });
    }
    const updated = await updateApplicationStatus(
      db,
      application.id,
      "interview_invited",
    );
    if (!updated)
      throw new Error("Could not update the demo application status");
    application = updated;
  }

  if (!events.some(({ type }) => type === "interview")) {
    const nextWeek = new Date(Date.now() + 7 * 86_400_000);
    const date = new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeZone: "Asia/Jakarta",
    }).format(nextWeek);
    await writeInterviewMessage(db, application, {
      time: `${date}, 10:00 WIB`,
      format: "Online",
      state: "Scheduled",
      details:
        "Demo only. A 30-minute introductory interview with the hiring team. Please have your résumé ready.",
      link: "https://example.com/mock-interview",
    });
  }

  // Replays the two unread badges without adding messages to the demo history.
  await db
    .update(messages)
    .set({ readAt: null })
    .where(
      and(
        eq(messages.userId, user.id),
        eq(messages.applicationId, application.id),
        or(
          eq(messages.type, "interview"),
          and(
            eq(messages.type, "application_progress"),
            sql`json_extract(${messages.payload}, '$.status') = 'interview_invited'`,
          ),
        ),
      ),
    );
}

// Serialize seed runs that share the same local D1 state.
const lock = "../../.wrangler/mock-interview.lock";
await mkdir(lock);
try {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: "wrangler.jsonc",
    persist: { path: "../../.wrangler/state" },
    remoteBindings: false,
  });
  try {
    await seedInterview(createDb(proxy.env.DB));
  } finally {
    await proxy.dispose();
  }
} finally {
  await rmdir(lock);
}

console.log(
  `Mock interview ready. Sign in as ${email} with the local dev server's console code, then open /en/messages.`,
);
