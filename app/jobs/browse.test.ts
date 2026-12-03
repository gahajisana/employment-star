import { describe, expect, it } from "vitest";

import { DEMO_JOBS } from "../home/demo";
import {
  browseJobs,
  DEFAULT_JOBS_FILTERS,
  listIndustries,
  readFilters,
  writeFilters,
} from "./browse";

describe("readFilters", () => {
  it("returns defaults for an empty query", () => {
    expect(readFilters(new URLSearchParams())).toEqual(DEFAULT_JOBS_FILTERS);
  });

  it("reads valid filter values from the URL", () => {
    const filters = readFilters(
      new URLSearchParams(
        "q=React&industry=Perbankan&province=DKI+Jakarta&city=Jakarta+Pusat&jobType=internship&language=en&salaryRange=from5to10&sort=highestSalary&page=3",
      ),
    );
    expect(filters).toEqual({
      keyword: "React",
      industry: "Perbankan",
      province: "DKI Jakarta",
      city: "Jakarta Pusat",
      jobType: "internship",
      language: "en",
      salaryRange: "from5to10",
      sort: "highestSalary",
      page: 3,
    });
  });

  it("falls back to defaults for invalid or stale values", () => {
    const filters = readFilters(
      new URLSearchParams(
        "industry=Nowhere&province=Atlantis&city=Jakarta+Pusat&jobType=ceo&language=fr&salaryRange=millionaire&sort=random&page=-2",
      ),
    );
    expect(filters).toEqual(DEFAULT_JOBS_FILTERS);
  });

  it("drops a city that does not belong to the selected province", () => {
    const filters = readFilters(
      new URLSearchParams("province=Bali&city=Jakarta+Pusat"),
    );
    expect(filters.province).toBe("Bali");
    expect(filters.city).toBe("");
  });
});

describe("writeFilters", () => {
  it("writes only non-default values", () => {
    const params = writeFilters({
      ...DEFAULT_JOBS_FILTERS,
      keyword: "Telkom",
      page: 2,
    });
    expect(params.get("q")).toBe("Telkom");
    expect(params.get("page")).toBe("2");
    expect(params.get("sort")).toBeNull();
    expect(params.get("industry")).toBeNull();
  });

  it("round-trips through readFilters", () => {
    const filters = {
      ...DEFAULT_JOBS_FILTERS,
      province: "DKI Jakarta",
      city: "Jakarta Selatan",
      sort: "oldest" as const,
      page: 2,
    };
    expect(readFilters(writeFilters(filters))).toEqual(filters);
  });

  it("keeps unrelated query parameters", () => {
    const params = writeFilters(
      DEFAULT_JOBS_FILTERS,
      new URLSearchParams("utm=campaign"),
    );
    expect(params.get("utm")).toBe("campaign");
  });
});

describe("listIndustries", () => {
  it("returns unique industries in employer order", () => {
    const industries = listIndustries();
    expect(industries.length).toBeGreaterThan(3);
    expect(new Set(industries).size).toBe(industries.length);
    expect(industries).toContain("Perbankan");
    expect(industries).toContain("E-commerce");
  });
});

describe("browseJobs", () => {
  it("returns all jobs with default filters, newest first", () => {
    const jobs = browseJobs(DEMO_JOBS, DEFAULT_JOBS_FILTERS);
    expect(jobs).toHaveLength(DEMO_JOBS.length);
    expect(jobs[0].postedDaysAgo).toBe(0);
    expect(jobs[0].id).toBe("telkom-frontend");
  });

  it("sorts oldest first and by highest salary", () => {
    const oldest = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      sort: "oldest",
    });
    expect(oldest[0].postedDaysAgo).toBe(23);

    const richest = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      sort: "highestSalary",
    });
    expect(richest[0].salaryMax).toBe(
      Math.max(...DEMO_JOBS.map((job) => job.salaryMax ?? 0)),
    );
  });

  it("filters by keyword across title, company, and skills", () => {
    const jobs = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      keyword: "react",
    });
    expect(jobs.length).toBeGreaterThan(0);
    expect(
      jobs.every((job) =>
        [job.title, job.companyName, ...job.skills]
          .join(" ")
          .toLowerCase()
          .includes("react"),
      ),
    ).toBe(true);
  });

  it("filters by industry and province/city", () => {
    const banking = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      industry: "Perbankan",
    });
    expect(banking.length).toBeGreaterThan(0);
    expect(
      banking.every((job) => job.companyName === "PT. Bank Central Asia"),
    ).toBe(true);

    const surabaya = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      province: "Jawa Timur",
      city: "Kota Surabaya",
    });
    expect(surabaya.length).toBe(1);
    expect(surabaya[0].id).toBe("gojek-operations");
  });

  it("filters by job type and language", () => {
    const internships = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      jobType: "internship",
    });
    expect(internships.every((job) => job.jobType === "internship")).toBe(true);

    const english = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      language: "en",
    });
    expect(english.every((job) => job.languages.includes("en"))).toBe(true);
  });

  it("filters by salary range and skips undisclosed salaries", () => {
    const jobs = browseJobs(DEMO_JOBS, {
      ...DEFAULT_JOBS_FILTERS,
      salaryRange: "from5to10",
    });
    expect(jobs.length).toBeGreaterThan(0);
    for (const job of jobs) {
      expect(job.salaryMin).not.toBeNull();
      const min = job.salaryMin!;
      const max = job.salaryMax ?? min;
      expect(max >= 5_000_000 && min <= 10_000_000).toBe(true);
    }
  });
});
