import { describe, expect, it } from "vitest";

import { isCityOf } from "../data/regions";
import { salaryError } from "../jobs/browse";
import { DEMO_EMPLOYERS, DEMO_JOBS } from "./demo";

describe("sample jobs", () => {
  it("includes at least twenty coherent sample jobs with valid cascade locations", () => {
    expect(DEMO_JOBS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(DEMO_JOBS.map((job) => job.id)).size).toBe(DEMO_JOBS.length);
    for (const job of DEMO_JOBS) {
      expect(
        DEMO_EMPLOYERS.some((employer) => employer.id === job.employerId),
      ).toBe(true);
      expect(isCityOf(job.province, job.city)).toBe(true);
      expect(salaryError(job)).toBeUndefined();
    }
  });
});
