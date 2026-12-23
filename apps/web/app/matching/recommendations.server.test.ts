import { type } from "arktype";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { createDb, type AppDb } from "@employment-star/db";
import { jobs } from "@employment-star/db/schema";
import { jobSummary } from "../jobs/jobs.contracts";
import { saveJobIntention, saveSection } from "../resume/resume.server";
import { createTestJobCatalog } from "../test/jobs";
import { getRecommendations } from "./recommendations.server";

let db: AppDb;
beforeEach(async () => {
  const d1 = await createTestJobCatalog();
  db = createDb(d1);
  await d1
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES ('A', 'en', 1, 1)",
    )
    .run();
});

async function profile(expectedRole: string, city: string) {
  await saveSection(
    db,
    "A",
    "professionalSkills",
    { entries: [{ name: "SQL", level: "advanced" }], none: false },
    0,
  );
  await saveJobIntention(db, "A", {
    expectedRole,
    salaryMin: null,
    salaryMax: null,
    province: "DKI Jakarta",
    city,
    jobSeekingStatus: "lookingForAJob",
  });
}

describe("getRecommendations", () => {
  it("is not ready without a CV profile", async () => {
    expect(await getRecommendations(db, "A")).toEqual({
      cvReady: false,
      items: [],
    });
  });

  it("returns at most 6 open jobs, best first, as public summaries", async () => {
    await profile("Staf Dukungan", "Jakarta Selatan");
    const { cvReady, items } = await getRecommendations(db, "A");
    expect(cvReady).toBe(true);
    expect(items).toHaveLength(6);
    expect(items.map((i) => i.job.id)).not.toContain("JOB-005"); // closed
    for (const { job, match } of items) {
      expect(match.score).toBeGreaterThanOrEqual(50);
      expect(jobSummary(job)).not.toBeInstanceOf(type.errors);
      expect(job).not.toHaveProperty("experienceMinYears");
    }
  });

  it("keeps only scores >= 50, sorted by score", async () => {
    await profile("Analis Data", "Jakarta Pusat");
    const { items } = await getRecommendations(db, "A");
    // Only JOB-001 asks for SQL (read from its requirements); the rest ask "Teliti".
    expect(items.map((i) => i.match.score)).toEqual([93]);
    expect(items.at(-1)?.job.id).toBe("JOB-001");
  });

  it("ranks jobs using their stored skill requirements", async () => {
    await profile("Analis Data", "Jakarta Pusat");
    await db
      .update(jobs)
      .set({ skills: ["Python"] })
      .where(eq(jobs.id, "JOB-001"));

    const { items } = await getRecommendations(db, "A");
    expect(items[0]).toMatchObject({
      job: { id: "JOB-001" },
      match: { score: 73 }, // stored skills win over the requirements text
    });
    expect(items[0]?.job).not.toHaveProperty("skills");
  });
});
