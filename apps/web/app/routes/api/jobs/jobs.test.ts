import { eq } from "drizzle-orm";
import { RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDb } from "@employment-star/db";
import { jobs, users } from "@employment-star/db/schema";
import {
  getJobDetail,
  listSavedJobs,
  listOpenJobs,
  saveJob,
} from "../../../jobs/catalog.server";
import { jobsContracts } from "../../../jobs/jobs.contracts";
import { createTestD1 } from "../../../test/d1";
import { createTestJobCatalog } from "../../../test/jobs";
import { action as detailAction, loader as detailLoader } from "./detail";
import { action as listAction, loader as listLoader } from "./index";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));

beforeEach(async () => {
  state.db = await createTestJobCatalog();
});

function args(path: string) {
  const url = new URL(path, "https://example.test");
  return {
    request: new Request(url),
    url,
    context: new RouterContextProvider(),
  };
}

const list = (query = "") =>
  listLoader({
    ...args(`/api/jobs${query}`),
    params: {},
    pattern: "/api/jobs",
  });
const detail = (jobId: string) =>
  detailLoader({
    ...args(`/api/jobs/${jobId}`),
    params: { jobId },
    pattern: "/api/jobs/:jobId",
  });

async function results(query?: string) {
  const response = await list(query);
  expect(response.status).toBe(200);
  return jobsContracts.list.responses[200].assert(await response.json());
}

describe("employer positions", () => {
  const change = (values: Partial<typeof jobs.$inferInsert>) =>
    createDb(state.db).update(jobs).set(values).where(eq(jobs.id, "JOB-001"));

  it("counts an open job as closed after its deadline", async () => {
    const db = createDb(state.db);
    const open = async () => (await listOpenJobs(db)).map(({ job }) => job.id);
    await change({ status: "open", deadline: "2999-01-01" });
    expect((await getJobDetail(db, "JOB-001"))?.job.status).toBe("open");
    expect(await open()).toContain("JOB-001");
    await change({ deadline: "2020-01-01" });
    expect((await getJobDetail(db, "JOB-001"))?.job.status).toBe("closed");
    expect(await open()).not.toContain("JOB-001");
  });

  it("hides a saved job that went back to draft", async () => {
    const db = createDb(state.db);
    const now = new Date();
    await db.insert(users).values({ id: "U1", createdAt: now, updatedAt: now });
    await saveJob(db, "U1", "JOB-001");
    expect(await listSavedJobs(db, "U1")).toHaveLength(1);
    await change({ status: "draft" });
    expect(await listSavedJobs(db, "U1")).toEqual([]);
  });

  it("cleans the stored description again before showing it", async () => {
    await change({ description: "<p>Halo<script>x()</script></p>" });
    const job = await getJobDetail(createDb(state.db), "JOB-001");
    expect(job?.description).toBe("<p>Halo</p>");
  });
});

describe("public jobs API", () => {
  it("returns nine jobs by default with stable pages and unfiltered catalog facets", async () => {
    const first = await results();
    expect(first).toMatchObject({
      total: 12,
      page: 1,
      size: 9,
      hasMore: true,
    });
    expect(first.items).toHaveLength(9);
    expect(first.items[0].id).toBe("JOB-002");
    expect(first.facets).toEqual({
      industries: ["Teknologi", "Telekomunikasi"],
      regions: [
        { province: "DI Yogyakarta", cities: ["Yogyakarta"] },
        {
          province: "DKI Jakarta",
          cities: ["Jakarta Pusat", "Jakarta Selatan"],
        },
      ],
      hasMonthlySalary: true,
    });

    const last = await results("?page=100");
    expect(last).toMatchObject({ total: 12, page: 2, hasMore: false });
    expect(last.items.map(({ id }) => id)).toEqual([
      "JOB-010",
      "JOB-011",
      "JOB-012",
    ]);
    expect(
      first.items.some(({ id }) => last.items.some((job) => job.id === id)),
    ).toBe(false);
    const oldest = await results("?sort=oldest&size=1");
    expect(oldest.items.map(({ id }) => id)).toEqual(["JOB-004"]);
  });

  it("combines keyword, job type, education, language, work mode, and location filters", async () => {
    const query = new URLSearchParams({
      q: "junior data ANALYST",
      industry: "Telekomunikasi",
      province: "DKI Jakarta",
      city: "Jakarta Pusat",
      education: "generalDiploma",
      language: "en",
      workType: "offSite",
    });
    query.append("jobType", "internship");
    query.append("jobType", "fullTime");
    const matched = await results(`?${query}`);
    expect(matched.total).toBe(1);
    expect(matched.items.map(({ id }) => id)).toEqual(["JOB-001"]);
    expect(matched.facets.regions).toHaveLength(2);

    expect((await results("?q=sql")).items.map(({ id }) => id)).toEqual([
      "JOB-001",
    ]);
    expect((await results("?q=awan")).items.map(({ id }) => id)).toEqual([
      "JOB-003",
    ]);
    expect(await results("?q=%25&page=9")).toMatchObject({
      total: 0,
      items: [],
      page: 1,
    });
    expect(
      (await results("?province=DI+Yogyakarta&city=Jakarta+Pusat")).total,
    ).toBe(0);

    // Home offers "Kota Yogyakarta"; the posting says "Yogyakarta".
    const cityQuery = "?province=DI+Yogyakarta&city=";
    const bare = await results(`${cityQuery}Yogyakarta`);
    expect(bare.total).toBe(1);
    expect((await results(`${cityQuery}Kota+Yogyakarta`)).total).toBe(
      bare.total,
    );
  });

  it("only uses known monthly pay for salary overlap and sorting", async () => {
    const monthly = await results(
      "?salaryRange=above20&salaryMin=5000000&salaryMax=9000000&sort=highestSalary",
    );
    expect(monthly.items.map(({ id }) => id)).toEqual(["JOB-004", "JOB-002"]);
    const highest = await results("?sort=highestSalary");
    expect(highest.items.slice(0, 3).map(({ id }) => id)).toEqual([
      "JOB-004",
      "JOB-002",
      "JOB-001",
    ]);
  });

  it("matches inclusive preset ranges against listed pay, including pay with an unverified period", async () => {
    const listed = await results(
      "?salaryRange=from5to10&sort=highestListedSalary",
    );
    expect(listed.items.map(({ id }) => id)).toEqual([
      "JOB-001",
      "JOB-004",
      "JOB-002",
    ]);
    expect(listed.items[0].salaryPeriod).toBeNull();
    expect(
      (await results("?salaryRange=under5")).items.map(({ id }) => id),
    ).toEqual(["JOB-002"]);
    expect(
      (await results("?salaryRange=from10to15")).items.map(({ id }) => id),
    ).toEqual(["JOB-001"]);
    expect((await results("?salaryRange=above20")).total).toBe(0); // The Rp 98M fixture is annual.
    const highest = await results("?sort=highestListedSalary&size=3");
    expect(highest.items.map(({ id }) => id)).toEqual([
      "JOB-001",
      "JOB-004",
      "JOB-002",
    ]);
  });

  it("returns a 400 JSON envelope for invalid queries", async () => {
    const response = await list(
      "?city=Yogyakarta&jobType=invalid&salaryMin=20&salaryMax=10&size=999&page=0",
    );
    expect(response.status).toBe(400);
    expect(
      jobsContracts.list.responses[400].assert(await response.json()),
    ).toMatchObject({
      code: "VALIDATION_FAILED",
      errors: {
        city: "REQUIRES_PROVINCE",
        jobType: "INVALID_OPTION",
        salaryMax: "INVALID_RANGE",
        size: "INVALID_NUMBER",
        page: "INVALID_NUMBER",
      },
    });
  });

  it("returns bilingual detail and company content without exposing source metadata", async () => {
    const response = await detail("JOB-001");
    expect(response.status).toBe(200);
    const raw = await response.json();
    const body = jobsContracts.detail.responses[200].assert(raw);
    expect(body.detail).toMatchObject({
      job: {
        id: "JOB-001",
        title: "Analis Data Junior",
        titleEn: "Junior Data Analyst",
        company: { id: "CMP-001", logoUrl: "/company-logos/cmp_example.png" },
        educationLevels: ["generalDiploma", "bachelorSDegree"],
        languageRequirements: [
          { language: "id", level: "native" },
          { language: "en", level: "businessProficiency" },
        ],
        salaryMin: 8_000_000,
        salaryMax: 10_000_000,
        salaryPeriod: null,
        postedAt: null,
        status: null,
      },
      responsibilities: "Mengolah <strong>data</strong> operasional.",
      responsibilitiesEn: "Process operational data.",
      requirementsEn: "Knowledge of SQL.",
      experience: { minYears: 1, maxYears: 2 },
      headcount: 2,
      workAddress: null,
      companyDescription: "Perusahaan telekomunikasi.",
      companyDescriptionEn: "Telecommunications company.",
    });
    expect(JSON.stringify(raw)).not.toMatch(
      /logoKey|sourceUrl|collectedOn|collector|source\.example/i,
    );
    expect(body.detail.similarJobs).toHaveLength(6);
    expect(body.detail.similarJobs.map(({ id }) => id)).not.toEqual(
      expect.arrayContaining(["JOB-001"]),
    );
    expect(
      body.detail.similarJobs.some(({ status }) => status === "closed"),
    ).toBe(false);

    const unrelated = jobsContracts.detail.responses[200].assert(
      await (await detail("JOB-003")).json(),
    );
    expect(unrelated.detail.similarJobs).toEqual([]);
    expect(unrelated.detail.job.company.logoUrl).toBeNull();
  });

  it.each(["JOB-999", "bca-data", "2"])(
    "returns 404 for the non-catalog ID %s",
    async (id) => {
      const response = await detail(id);
      expect(response.status).toBe(404);
      expect(
        jobsContracts.detail.responses[404].assert(await response.json()).code,
      ).toBe("NOT_FOUND");
    },
  );

  it("never exposes an employer's draft", async () => {
    const db = createDb(state.db);
    await db
      .update(jobs)
      .set({ status: "draft", province: "Bali", city: "Kota Denpasar" })
      .where(eq(jobs.id, "JOB-001"));
    await db.insert(users).values({
      id: "A",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const listing = await results("?size=50");
    expect(listing.total).toBe(11);
    expect(listing.facets.regions.map((r) => r.province)).not.toContain("Bali");
    expect((await detail("JOB-001")).status).toBe(404);
    expect((await listOpenJobs(db)).map(({ job }) => job.id)).not.toContain(
      "JOB-001",
    );
    expect(await saveJob(db, "A", "JOB-001")).toBe(false);
    const similar = await getJobDetail(db, "JOB-002");
    expect(similar?.similarJobs.map((job) => job.id)).not.toContain("JOB-001");
  });

  it("returns an empty catalog without loading demo jobs", async () => {
    state.db = createTestD1();
    expect(await results()).toMatchObject({
      items: [],
      total: 0,
      hasMore: false,
      facets: { regions: [], industries: [], hasMonthlySalary: false },
    });
  });

  it.each([listAction, detailAction])(
    "does not accept mutations",
    async (action) => {
      const response = action();
      expect(response.status).toBe(405);
      expect(response.headers.get("Allow")).toBe("GET, HEAD");
      expect(
        jobsContracts.list.responses[405].assert(await response.json()).code,
      ).toBe("METHOD_NOT_ALLOWED");
    },
  );
});
