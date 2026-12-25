import { describe, expect, it } from "vitest";

import {
  DEFAULT_JOBS_FILTERS,
  readFilters,
  salaryError,
  writeFilters,
} from "./browse";

describe("readFilters", () => {
  it("returns defaults for an empty query", () => {
    expect(readFilters(new URLSearchParams())).toEqual({
      filters: DEFAULT_JOBS_FILTERS,
      errors: {},
    });
  });

  it("reads valid filter values from the URL", () => {
    const { filters, errors } = readFilters(
      new URLSearchParams(
        "q=++React++&industry=Perbankan&province=DKI+Jakarta&city=Jakarta+Pusat&jobType=internship&jobType=fullTime&jobType=internship&education=S1&workType=offSite&language=en&salaryRange=from5to10&sort=highestSalary&page=3&size=5",
      ),
    );
    expect(errors).toEqual({});
    expect(filters).toEqual({
      keyword: "React",
      industry: "Perbankan",
      province: "DKI Jakarta",
      city: "Jakarta Pusat",
      jobTypes: ["internship", "fullTime"],
      education: "bachelorSDegree",
      workType: "offSite",
      language: "en",
      salaryRange: "from5to10",
      salaryMin: null,
      salaryMax: null,
      sort: "highestSalary",
      page: 3,
      size: 5,
    });
  });

  it("describes invalid values and gives the UI a safe fallback", () => {
    const { filters, errors } = readFilters(
      new URLSearchParams(
        "city=Jakarta+Pusat&jobType=ceo&workType=anywhere&language=fr&education=unknown&salaryRange=millionaire&sort=random&page=-2&size=51",
      ),
    );
    expect(filters).toEqual(DEFAULT_JOBS_FILTERS);
    expect(errors).toEqual({
      city: "REQUIRES_PROVINCE",
      jobType: "INVALID_OPTION",
      workType: "INVALID_OPTION",
      language: "INVALID_OPTION",
      education: "INVALID_OPTION",
      salaryRange: "INVALID_OPTION",
      sort: "INVALID_OPTION",
      page: "INVALID_NUMBER",
      size: "INVALID_NUMBER",
    });
  });

  it("limits keywords, rejects reversed salary bounds, and prefers explicit bounds", () => {
    const { filters, errors } = readFilters(
      new URLSearchParams({
        q: "a".repeat(51),
        salaryMin: "10",
        salaryMax: "0",
        salaryRange: "from5to10",
      }),
    );
    expect(errors).toEqual({ salaryMax: "INVALID_RANGE", q: "TOO_LONG" });
    expect(filters).toMatchObject({
      keyword: "a".repeat(50),
      salaryRange: "",
      salaryMin: null,
      salaryMax: null,
    });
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

  it("round-trips a listed salary preset without turning it into monthly bounds", () => {
    const filters = {
      ...DEFAULT_JOBS_FILTERS,
      salaryRange: "above20" as const,
      sort: "highestListedSalary" as const,
    };
    const params = writeFilters(filters);
    expect(params.toString()).toBe(
      "salaryRange=above20&sort=highestListedSalary",
    );
    expect(readFilters(params)).toEqual({ filters, errors: {} });
  });

  it("round-trips explicit bounds and repeated job types", () => {
    const filters = {
      ...DEFAULT_JOBS_FILTERS,
      province: "DKI Jakarta",
      city: "Jakarta Selatan",
      jobTypes: ["internship", "contract"] as const,
      salaryMin: 0,
      salaryMax: 8_000_000,
      sort: "oldest" as const,
      page: 2,
    };
    const params = writeFilters(
      { ...filters, jobTypes: [...filters.jobTypes] },
      new URLSearchParams("salaryRange=from5to10"),
    );
    expect(params.get("salaryRange")).toBeNull();
    expect(params.getAll("jobType")).toEqual(filters.jobTypes);
    expect(readFilters(params)).toEqual({ filters, errors: {} });
  });

  it("keeps unrelated query parameters", () => {
    const params = writeFilters(
      DEFAULT_JOBS_FILTERS,
      new URLSearchParams("utm=campaign"),
    );
    expect(params.get("utm")).toBe("campaign");
  });
});

describe("salaryError", () => {
  it("rejects negative or fractional salaries and a reversed bound", () => {
    expect(salaryError({ salaryMin: -1, salaryMax: null })).toBe(
      "salaryValuesMustBeZeroOrMore",
    );
    expect(salaryError({ salaryMin: null, salaryMax: 1.5 })).toBe(
      "salaryValuesMustBeZeroOrMore",
    );
    expect(salaryError({ salaryMin: 2, salaryMax: 1 })).toBe(
      "minimumSalaryCannotBeHigherThanMaximumSalary",
    );
    expect(salaryError({ salaryMin: 0, salaryMax: null })).toBeUndefined();
  });
});
