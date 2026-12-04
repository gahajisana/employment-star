import { env } from "cloudflare:workers";
import {
  Button,
  ConfigProvider,
  Empty,
  Select,
  Skeleton,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { Fragment, useState } from "react";
import {
  Link,
  useLoaderData,
  useLocation,
  useNavigation,
  useSearchParams,
} from "react-router";

import { createDb } from "../db/index.server";
import { HOME_THEME } from "../home/theme";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  translate,
  useLang,
  useT,
} from "../i18n";
import {
  DEFAULT_JOBS_FILTERS,
  readFilters,
  SORTS,
  writeFilters,
  type JobsFilters,
} from "../jobs/browse";
import { browseCatalog } from "../jobs/catalog.server";
import { CompanyLogo } from "../jobs/company-logo";
import { formatLanguages, formatSalary, JOB_SORT_LABELS } from "../jobs/format";
import type { JobSummary } from "../jobs/jobs.contracts";
import { JobsFiltersForm } from "../jobs/jobs-filters";
import { jobDetailLink } from "../jobs/links";
import { JobsLoadError } from "../jobs/load-error";
import { PostedDate } from "../jobs/posted-date";
import type { Route } from "./+types/jobs";

export async function loader({ url }: Route.LoaderArgs) {
  const { filters } = readFilters(url.searchParams);
  return { filters, listing: await browseCatalog(createDb(env.DB), filters) };
}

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

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadJobs" />;
}

function JobLanguages({
  requirements,
}: {
  requirements: JobSummary["languageRequirements"];
}) {
  const lang = useLang();
  if (!requirements.length) return <>—</>;
  const fullNames = formatLanguages(requirements, lang);
  return (
    <span className="whitespace-nowrap" title={fullNames}>
      <span aria-hidden>
        {requirements.map(({ language }) => language.toUpperCase()).join(" / ")}
      </span>
      <span className="sr-only">{fullNames}</span>
    </span>
  );
}

const pageButton =
  "grid size-9 place-items-center rounded-xl border border-solid border-[#E5E7EB] bg-white text-sm font-semibold text-[#4B5563] hover:border-[#265FF3] hover:text-[#265FF3]";

function Pagination({
  page,
  pageCount,
  onPage,
}: {
  page: number;
  pageCount: number;
  onPage: (value: number) => void;
}) {
  const t = useT();
  const pages = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b);
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label={t("countPages", { count: pageCount })}
      className="mt-6 flex justify-center"
    >
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {page > 1 && (
          <li>
            <button
              type="button"
              aria-label={t("previous")}
              className={pageButton}
              onClick={() => onPage(page - 1)}
            >
              ←
            </button>
          </li>
        )}
        {pages.map((number, index) => (
          <Fragment key={number}>
            {index > 0 && number - pages[index - 1] > 1 && (
              <li aria-hidden className="grid size-9 place-items-center">
                …
              </li>
            )}
            <li>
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
                  className={pageButton}
                  onClick={() => onPage(number)}
                >
                  {number}
                </button>
              )}
            </li>
          </Fragment>
        ))}
        {page < pageCount && (
          <li>
            <button
              type="button"
              aria-label={t("next")}
              className={pageButton}
              onClick={() => onPage(page + 1)}
            >
              →
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}

export default function Jobs() {
  const t = useT();
  const lang = useLang();
  const { filters: committed, listing } = useLoaderData<typeof loader>();
  const { pathname, search } = useLocation();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const [resetKey, setResetKey] = useState(0);
  const pending = navigation.location?.pathname === pathname;
  const pendingParams = pending
    ? new URLSearchParams(navigation.location?.search)
    : null;
  const filters = pendingParams
    ? readFilters(pendingParams).filters
    : committed;
  const { items, total, page, size, facets } = listing;

  const commit = (next: JobsFilters) =>
    setParams(writeFilters(next, pendingParams ?? params), {
      preventScrollReset: true,
    });
  const update = (patch: Partial<JobsFilters>) =>
    commit({ ...filters, ...patch, page: 1 });
  const clear = () => {
    setResetKey((value) => value + 1);
    commit(DEFAULT_JOBS_FILTERS);
  };
  const detail = (id: string) => jobDetailLink(lang, id, search);
  const subtitle = (job: JobSummary) =>
    `${job.company.name} · ${job.workType === "remote" ? t("remote") : job.city}`;
  const salary = (job: JobSummary) =>
    formatSalary(job, lang).replaceAll("Rp ", "Rp\u00a0");

  const columns: ColumnsType<JobSummary> = [
    {
      title: t("jobs"),
      key: "job",
      render: (_, job) => (
        <div className="flex items-start gap-2 sm:items-center sm:gap-3">
          <CompanyLogo company={job.company} />
          <span className="flex min-w-0 flex-col">
            <Link
              to={detail(job.id)}
              lang="id"
              className="text-[15px] leading-snug font-extrabold wrap-break-word text-[#B3281E] no-underline hover:underline"
            >
              {job.title}
            </Link>
            <span
              className="line-clamp-2 text-xs text-[#6B7280] lg:line-clamp-1"
              title={subtitle(job)}
            >
              {subtitle(job)}
            </span>
            <span className="mt-1 flex flex-col text-xs text-[#4B5563] md:hidden">
              <span className="font-semibold">{salary(job)}</span>
              <span>
                {t(job.jobType)}
                {job.languageRequirements.length > 0 && (
                  <>
                    {" "}
                    · <JobLanguages requirements={job.languageRequirements} />
                  </>
                )}
              </span>
              {job.postedAt && <PostedDate postedAt={job.postedAt} />}
            </span>
          </span>
        </div>
      ),
    },
    {
      title: t("company"),
      key: "company",
      responsive: ["md"],
      render: (_, job) => job.company.name,
    },
    {
      title: t("city"),
      key: "city",
      responsive: ["lg"],
      render: (_, job) => (
        <span className="text-[#4B5563] xl:whitespace-nowrap">{job.city}</span>
      ),
    },
    {
      title: t("jobType"),
      key: "jobType",
      responsive: ["md"],
      render: (_, job) => (
        <Tag color="blue" variant="filled" className="m-0 whitespace-nowrap">
          {t(job.jobType)}
        </Tag>
      ),
    },
    {
      title: t("salary"),
      key: "salary",
      responsive: ["md"],
      render: (_, job) => (
        <span className="text-sm font-semibold xl:whitespace-nowrap">
          {salary(job)}
        </span>
      ),
    },
    {
      title: t("posted"),
      key: "posted",
      responsive: ["lg"],
      render: (_, job) =>
        job.postedAt ? (
          <span className="text-xs text-[#6B7280]">
            <PostedDate postedAt={job.postedAt} />
          </span>
        ) : (
          <span
            className="text-xs text-[#6B7280]"
            title={t("postingDateNotAvailable")}
          >
            <span aria-hidden>—</span>
            <span className="sr-only">{t("postingDateNotAvailable")}</span>
          </span>
        ),
    },
    {
      title: t("language"),
      key: "language",
      responsive: ["md"],
      render: (_, job) => (
        <span className="text-sm font-bold">
          <JobLanguages requirements={job.languageRequirements} />
        </span>
      ),
    },
    {
      key: "detail",
      responsive: ["md"],
      render: (_, job) => (
        <Link
          to={detail(job.id)}
          className="inline-flex items-center rounded-full border border-solid border-[#E8392B] px-4 py-1.5 text-sm font-bold whitespace-nowrap text-[#E8392B] no-underline hover:bg-[#E8392B] hover:text-white"
        >
          {t("viewDetails")}
        </Link>
      ),
    },
  ];

  return (
    <ConfigProvider theme={HOME_THEME}>
      <main className="mx-auto w-full max-w-[1240px] px-5 py-7 sm:py-9">
        <section
          aria-labelledby="jobs-title"
          className="min-w-0 rounded-[20px] border border-solid border-[#E5E7EB] bg-white p-5 shadow-sm sm:p-7"
        >
          <h1 id="jobs-title" className="sr-only">
            {t("jobs")}
          </h1>
          <JobsFiltersForm
            filters={filters}
            facets={facets}
            resetKey={resetKey}
            update={update}
          />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-0 border-t border-solid border-[#F1F2F4] pt-4">
            <p
              role="status"
              aria-live="polite"
              className="m-0 text-sm font-semibold text-[#4B5563]"
            >
              {pending
                ? t("loading")
                : t(total === 1 ? "countJobFound" : "countJobsFound", {
                    count: new Intl.NumberFormat(LOCALES[lang]).format(total),
                  })}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-[#6B7280]">{t("sortBy")}</span>
              <Select
                size="small"
                aria-label={t("sortBy")}
                value={filters.sort}
                options={SORTS.filter(
                  (value) =>
                    value !== "highestSalary" ||
                    facets.hasMonthlySalary ||
                    filters.sort === value,
                ).map((value) => ({
                  value,
                  label: t(JOB_SORT_LABELS[value]),
                }))}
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

          <div aria-busy={pending}>
            {items.length > 0 ? (
              <>
                <Table<JobSummary>
                  rowKey="id"
                  columns={columns}
                  dataSource={items}
                  size="middle"
                  loading={pending}
                  pagination={false}
                  className="[&_.ant-table-content]:overflow-x-auto"
                />
                <Pagination
                  page={page}
                  pageCount={Math.ceil(total / size)}
                  onPage={(page) => commit({ ...filters, page })}
                />
              </>
            ) : pending ? (
              <Skeleton active />
            ) : (
              <Empty description={t("noJobsMatchYourFiltersTryRemovingSome")}>
                <Button onClick={clear}>{t("clearAll")}</Button>
              </Empty>
            )}
          </div>
        </section>
      </main>
    </ConfigProvider>
  );
}
