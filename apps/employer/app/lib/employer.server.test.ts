import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { createDb, type AppDb } from "@employment-star/db";
import { upsertEmployerUserByEmail } from "@employment-star/db/repositories/employer.server";
import { companies, employerUsers, jobs } from "@employment-star/db/schema";

import { createTestD1 } from "../test/d1";
import {
  createEmployerJob,
  listRecentJobs,
  type CreateEmployerJobInput,
} from "./employer.server";

const NOW = new Date("2026-12-23T00:00:00.000Z");

let db: AppDb;

beforeEach(() => {
  db = createDb(createTestD1());
});

function jobInput(
  overrides: Partial<CreateEmployerJobInput> = {},
): CreateEmployerJobInput {
  return {
    title: "Frontend Engineer",
    companyId: "__new__",
    newCompanyName: "PT Demo",
    city: "Jakarta Selatan",
    province: "DKI Jakarta",
    jobType: "fullTime",
    workType: "onSite",
    responsibilities: "",
    requirements: "",
    ...overrides,
  };
}

describe("createEmployerJob", () => {
  it("keeps the employer email out of default job text and collector fields", async () => {
    const employer = await upsertEmployerUserByEmail(
      db,
      "secret@example.com",
      NOW,
    );
    const { jobId, companyId } = await createEmployerJob(
      db,
      employer,
      jobInput(),
      NOW,
    );

    const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
    const [company] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId));

    expect(job.responsibilitiesId).not.toContain("secret@example.com");
    expect(job.collector).toBe("employer-demo");
    expect(company.collector).toBe("employer-demo");
  });

  it("rejects arbitrary city/province combinations", async () => {
    const employer = await upsertEmployerUserByEmail(
      db,
      "recruiter@example.com",
      NOW,
    );

    await expect(
      createEmployerJob(
        db,
        employer,
        jobInput({ city: "asdf", province: "DKI Jakarta" }),
        NOW,
      ),
    ).rejects.toThrow("City must be in the selected province.");
    expect(await db.select().from(companies)).toEqual([]);
  });

  it("keeps jobs when the employer account is deleted", async () => {
    const employer = await upsertEmployerUserByEmail(
      db,
      "owner@example.com",
      NOW,
    );
    const { jobId } = await createEmployerJob(db, employer, jobInput(), NOW);

    await db.delete(employerUsers).where(eq(employerUsers.id, employer.id));

    const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
    expect(job.employerUserId).toBeNull();
  });
});

describe("listRecentJobs", () => {
  it("does not expose employer emails to anonymous visitors", async () => {
    const employer = await upsertEmployerUserByEmail(
      db,
      "recruiter@example.com",
      NOW,
    );
    await createEmployerJob(db, employer, jobInput(), NOW);

    const recent = await listRecentJobs(db);

    expect(recent).toHaveLength(1);
    expect(recent[0]).not.toHaveProperty("collector");
    expect(JSON.stringify(recent)).not.toContain("recruiter@example.com");
  });
});
