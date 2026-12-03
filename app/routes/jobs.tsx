import { SearchOutlined } from "@ant-design/icons";
import { Button, ConfigProvider, Empty, Input, Select, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import {
  Link,
  useLocation,
  useSearchParams,
  type LinkProps,
} from "react-router";

import { REGIONS } from "../data/regions";
import { DEMO_JOBS, JOB_TYPES, type DemoJob } from "../home/demo";
import { HOME_THEME } from "../home/theme";
import {
  DEFAULT_LANG,
  isLang,
  translate,
  useLang,
  useT,
  type Lang,
} from "../i18n";
import {
  browseJobs,
  DEFAULT_JOBS_FILTERS,
  formatPosted,
  formatSalary,
  JOBS_PAGE_SIZE,
  KEYWORD_MAX,
  listIndustries,
  readFilters,
  SALARY_RANGES,
  writeFilters,
  type JobsFilters,
  type SalaryRangeId,
} from "../jobs/browse";
import { jobDetailLink } from "../jobs/links";
import type { Route } from "./+types/jobs";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [
    { title: `${translate(lang, "jobs")} | Employment Star` },
    {
      name: "description",
      content: translate(lang, "findTheJobThatFitsYourNextStep"),
    },
  ];
}

// Exact salary labels for the mockup's "Salary Range" dropdown.
function salaryRangeLabel(id: SalaryRangeId, lang: Lang): string {
  const money = (value: number) =>
    `Rp ${new Intl.NumberFormat("id-ID").format(value)}`;
  switch (id) {
    case "under5":
      return translate(lang, "upToAmount", { amount: money(5_000_000) });
    case "from5to10":
      return `${money(5_000_000)} – ${money(10_000_000)}`;
    case "from10to15":
      return `${money(10_000_000)} – ${money(15_000_000)}`;
    case "from15to20":
      return `${money(15_000_000)} – ${money(20_000_000)}`;
    case "above20":
      return translate(lang, "fromAmount", { amount: money(20_000_000) });
  }
}

function monogram(name: string) {
  return name.replace(/^PT\.?\s+/i, "")[0] ?? name[0];
}

export default function Jobs() {
  const t = useT();
  const lang = useLang();
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const [draft, setDraft] = useState(filters.keyword);

  const industries = useMemo(() => listIndustries(), []);
  const jobs = browseJobs(DEMO_JOBS, filters);
  const pageCount = Math.max(1, Math.ceil(jobs.length / JOBS_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const visible = jobs.slice(
    (page - 1) * JOBS_PAGE_SIZE,
    page * JOBS_PAGE_SIZE,
  );

  const commit = (next: JobsFilters) => {
    setParams(writeFilters(next, params), { preventScrollReset: true });
  };
  const update = (patch: Partial<JobsFilters>) => {
    commit({ ...filters, ...patch, page: 1 });
  };
  const clear = () => {
    setDraft("");
    commit(DEFAULT_JOBS_FILTERS);
  };
  const searchJobs = () => update({ keyword: draft.trim() });

  const detail = (id: string): LinkProps["to"] =>
    jobDetailLink(lang, id, search);

  const columns: ColumnsType<DemoJob> = [
    {
      title: t("jobs"),
      key: "job",
      render: (_, job) => (
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#C93226] text-sm font-extrabold text-white"
          >
            {monogram(job.companyName)}
          </span>
          <span className="flex min-w-0 flex-col">
            <Link
              to={detail(job.id)}
              className="text-[15px] leading-snug font-extrabold text-[#B3281E] no-underline hover:underline"
            >
              {job.title}
            </Link>
            <span className="text-xs text-[#6B7280]">
              {job.companyName} · {job.city}
            </span>
          </span>
        </div>
      ),
    },
    {
      title: t("company"),
      key: "company",
      responsive: ["md"],
      render: (_, job) => job.companyName,
    },
    {
      title: t("city"),
      key: "city",
      responsive: ["lg"],
      render: (_, job) => (
        <span className="text-sm text-[#4B5563]">{job.city}</span>
      ),
    },
    {
      title: t("jobType"),
      key: "jobType",
      render: (_, job) => (
        <Tag color="blue" variant="filled" className="m-0">
          {t(job.jobType)}
        </Tag>
      ),
    },
    {
      title: t("salary"),
      key: "salary",
      responsive: ["md"],
      render: (_, job) => (
        <span className="text-sm font-semibold whitespace-nowrap">
          {formatSalary(job, lang)}
        </span>
      ),
    },
    {
      title: t("posted"),
      key: "posted",
      responsive: ["lg"],
      render: (_, job) => (
        <span className="text-sm whitespace-nowrap text-[#6B7280]">
          {formatPosted(job.postedDaysAgo, lang)}
        </span>
      ),
    },
    {
      title: t("language"),
      key: "language",
      responsive: ["md"],
      render: (_, job) => (
        <span className="text-sm font-bold">
          {job.languages.map((language) => language.toUpperCase()).join(" / ")}
        </span>
      ),
    },
    {
      key: "apply",
      render: (_, job) => (
        <Link
          to={detail(job.id)}
          className="inline-flex items-center rounded-full border border-solid border-[#E8392B] px-4 py-1.5 text-sm font-bold whitespace-nowrap text-[#E8392B] no-underline hover:bg-[#E8392B] hover:text-white"
        >
          {t("applyNow")}
        </Link>
      ),
    },
  ];

  return (
    <ConfigProvider theme={HOME_THEME}>
      <main className="mx-auto w-full max-w-[1240px] px-5 py-7 sm:py-9">
        <section
          aria-labelledby="jobs-title"
          className="rounded-[20px] border border-solid border-[#E5E7EB] bg-white p-5 shadow-sm sm:p-7"
        >
          <h1 id="jobs-title" className="sr-only">
            {t("jobs")}
          </h1>

          {/* Keyword search */}
          <div className="mb-6 flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label={t("searchJobsOrCompanies")}
              placeholder={t("searchByJobTitleSkillsOrCompany")}
              prefix={<SearchOutlined aria-hidden className="text-[#9CA3AF]" />}
              value={draft}
              maxLength={KEYWORD_MAX}
              allowClear
              onChange={(event) => setDraft(event.target.value)}
              onClear={() => update({ keyword: "" })}
              onPressEnter={searchJobs}
            />
            <Button type="primary" className="shrink-0" onClick={searchJobs}>
              {t("search")}
            </Button>
          </div>

          {/* Filters */}
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#4B5563]">
                {t("industry")}
              </span>
              <Select
                aria-label={t("industry")}
                value={filters.industry || "all"}
                options={[
                  { value: "all", label: t("all") },
                  ...industries.map((industry) => ({
                    value: industry,
                    label: industry,
                  })),
                ]}
                onChange={(industry) =>
                  update({ industry: industry === "all" ? "" : industry })
                }
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#4B5563]">
                {t("province")}
              </span>
              <Select
                aria-label={t("province")}
                value={filters.province || "all"}
                options={[
                  { value: "all", label: t("allProvinces") },
                  ...Object.keys(REGIONS).map((province) => ({
                    value: province,
                    label: province,
                  })),
                ]}
                onChange={(province) =>
                  update({
                    province: province === "all" ? "" : province,
                    city: "",
                  })
                }
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#4B5563]">
                {t("city")}
              </span>
              <Select
                aria-label={t("city")}
                disabled={!filters.province}
                value={filters.city || "all"}
                options={[
                  { value: "all", label: t("allCities") },
                  ...(filters.province
                    ? REGIONS[filters.province].map((city) => ({
                        value: city,
                        label: city,
                      }))
                    : []),
                ]}
                onChange={(city) =>
                  update({ city: city === "all" ? "" : city })
                }
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#4B5563]">
                {t("jobType")}
              </span>
              <Select
                aria-label={t("jobType")}
                value={filters.jobType || "all"}
                options={[
                  { value: "all", label: t("all") },
                  ...JOB_TYPES.map((jobType) => ({
                    value: jobType,
                    label: t(jobType),
                  })),
                ]}
                onChange={(jobType) =>
                  update({
                    jobType:
                      jobType === "all" ? "" : (jobType as DemoJob["jobType"]),
                  })
                }
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#4B5563]">
                {t("language")}
              </span>
              <Select
                aria-label={t("language")}
                value={filters.language || "all"}
                options={[
                  { value: "all", label: t("all") },
                  { value: "en", label: t("english") },
                  { value: "id", label: t("indonesian") },
                ]}
                onChange={(language) =>
                  update({
                    language: language === "all" ? "" : (language as Lang),
                  })
                }
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#4B5563]">
                {t("salaryRange")}
              </span>
              <Select
                aria-label={t("salaryRange")}
                value={filters.salaryRange || "all"}
                options={[
                  { value: "all", label: t("all") },
                  ...SALARY_RANGES.map((range) => ({
                    value: range,
                    label: salaryRangeLabel(range, lang),
                  })),
                ]}
                onChange={(range) =>
                  update({
                    salaryRange:
                      range === "all" ? "" : (range as SalaryRangeId),
                  })
                }
              />
            </label>
          </div>

          {/* Results meta */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-0 border-t border-solid border-[#F1F2F4] pt-4">
            <p
              role="status"
              aria-live="polite"
              className="m-0 text-sm font-semibold text-[#4B5563]"
            >
              {t(jobs.length === 1 ? "countJobFound" : "countJobsFound", {
                count: jobs.length,
              })}
            </p>
            <div className="flex items-center gap-3">
              <span className="text-sm text-[#6B7280]">{t("sortBy")}</span>
              <Select
                size="small"
                aria-label={t("sortBy")}
                value={filters.sort}
                options={[
                  { value: "newest", label: t("newest") },
                  { value: "oldest", label: t("oldest") },
                  { value: "highestSalary", label: t("highestSalary") },
                ]}
                onChange={(sort) => update({ sort })}
              />
              <button
                type="button"
                onClick={clear}
                className="text-sm font-semibold text-[#6B7280] hover:text-[#1F2937]"
              >
                {t("reset")}
              </button>
            </div>
          </div>

          {/* Results table */}
          {jobs.length ? (
            <>
              <Table<DemoJob>
                rowKey="id"
                columns={columns}
                dataSource={visible}
                pagination={false}
                scroll={{ x: "max-content" }}
                className="jobs-table"
              />

              {/* Numbered pagination like the mockup (1, 2, 3, →). */}
              {pageCount > 1 && (
                <nav
                  aria-label={t("countPages", { count: pageCount })}
                  className="mt-6 flex justify-center"
                >
                  <ul className="m-0 flex list-none gap-2 p-0">
                    {Array.from({ length: pageCount }, (_, i) => i + 1).map(
                      (number) => (
                        <li key={number}>
                          {number === page ? (
                            <span
                              aria-current="page"
                              className="grid size-9 place-items-center rounded-xl bg-[#265FF3] text-sm font-bold text-white"
                            >
                              {number}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                commit({ ...filters, page: number })
                              }
                              className="grid size-9 place-items-center rounded-xl border border-solid border-[#E5E7EB] bg-white text-sm font-semibold text-[#4B5563] hover:border-[#265FF3] hover:text-[#265FF3]"
                            >
                              {number}
                            </button>
                          )}
                        </li>
                      ),
                    )}
                    {page < pageCount && (
                      <li>
                        <button
                          type="button"
                          aria-label={t("next")}
                          onClick={() => commit({ ...filters, page: page + 1 })}
                          className="grid size-9 place-items-center rounded-xl border border-solid border-[#E5E7EB] bg-white text-sm font-semibold text-[#4B5563] hover:border-[#265FF3] hover:text-[#265FF3]"
                        >
                          →
                        </button>
                      </li>
                    )}
                  </ul>
                </nav>
              )}
            </>
          ) : (
            <Empty description={t("noJobsMatchYourFiltersTryRemovingSome")}>
              <Button onClick={clear}>{t("clearAll")}</Button>
            </Empty>
          )}
        </section>
      </main>
    </ConfigProvider>
  );
}
