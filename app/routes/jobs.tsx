import { env } from "cloudflare:workers";
import { SearchOutlined } from "@ant-design/icons";
import { Button, ConfigProvider, Select } from "antd";
import { Fragment, useState } from "react";
import {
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
import { JOB_SORT_LABELS } from "../jobs/format";
import { JobCard } from "../jobs/job-card";
import { JobsFiltersForm, JobsSearch } from "../jobs/jobs-filters";
import { jobDetailLink } from "../jobs/links";
import { JobsLoadError } from "../jobs/load-error";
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

const pageButton =
  "grid size-10 cursor-pointer place-items-center rounded-[10px] border border-solid border-[#E5E7EB] bg-white text-sm font-medium text-[#334155] hover:border-brand hover:text-brand";

/** "{count} jobs found" with the number set in the serif accent, in any word order. */
function CountHeading({ total }: { total: number }) {
  const t = useT();
  const lang = useLang();
  const [before, after] = t(total === 1 ? "countJobFound" : "countJobsFound", {
    count: "\u0000",
  }).split("\u0000");
  return (
    <>
      {before}
      <span className="count-accent">
        {new Intl.NumberFormat(LOCALES[lang]).format(total)}
      </span>
      {after}
    </>
  );
}

/** Same shape as a card, shown while the first results load. */
function CardSkeleton() {
  const bar = "block rounded-md bg-[#EEF0F3]";
  return (
    <li
      aria-hidden
      className="flex flex-col gap-5 rounded-2xl border border-solid border-[#E5E7EB] bg-white p-6"
    >
      <span className="flex items-center gap-3.5">
        <span className="size-12 rounded-xl bg-[#EEF0F3]" />
        <span className="flex flex-col gap-2">
          <span className={`${bar} h-2.5 w-36`} />
          <span className={`${bar} h-2.5 w-20`} />
        </span>
      </span>
      <span className={`${bar} h-3.5 w-4/5`} />
      <span className={`${bar} h-2.5 w-3/5`} />
      <span className={`${bar} mt-2 h-3 w-2/5`} />
    </li>
  );
}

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
      className="mt-8 flex justify-center"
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
              <li
                aria-hidden
                className="grid size-10 place-items-center text-[#64748B]"
              >
                …
              </li>
            )}
            <li>
              {number === page ? (
                <span
                  aria-current="page"
                  className="grid size-10 place-items-center rounded-[10px] bg-brand text-sm font-medium text-white"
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

  const sort = (
    <label className="flex items-center gap-2 text-sm text-[#64748B]">
      {t("sortBy")}
      <Select
        aria-label={t("sortBy")}
        className="min-w-36"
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
    </label>
  );

  return (
    <ConfigProvider theme={HOME_THEME}>
      <main className="plain-headings">
        <section aria-label={t("jobs")}>
          <div className="hero-wash">
            <div className="page-wrap flex flex-col gap-5 px-gutter pt-8 pb-9">
              <h1
                role="status"
                aria-live="polite"
                className="m-0 text-[clamp(22px,2.4vw,28px)] font-semibold tracking-[-0.02em]"
              >
                {pending ? t("loading") : <CountHeading total={total} />}
              </h1>
              <JobsSearch
                keyword={filters.keyword}
                resetKey={resetKey}
                update={update}
              />
            </div>
          </div>

          <div className="z-10 border-0 border-b border-solid border-[#E5E7EB] bg-page lg:sticky lg:top-[68px]">
            <div className="page-wrap px-gutter py-3.5">
              <JobsFiltersForm
                filters={filters}
                facets={facets}
                resetKey={resetKey}
                update={update}
                onClear={clear}
                sort={sort}
              />
            </div>
          </div>

          <div aria-busy={pending} className="page-wrap px-gutter pt-6 pb-16">
            {items.length > 0 || pending ? (
              <>
                <ul
                  className={`m-0 grid list-none gap-5 p-0 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,400px),1fr))] ${
                    pending && items.length > 0 ? "opacity-60" : ""
                  }`}
                >
                  {items.length > 0
                    ? items.map((job) => (
                        <li key={job.id}>
                          <JobCard job={job} to={detail(job.id)} />
                        </li>
                      ))
                    : Array.from({ length: 6 }, (_, i) => (
                        <CardSkeleton key={i} />
                      ))}
                </ul>
                <Pagination
                  page={page}
                  pageCount={Math.ceil(total / size)}
                  onPage={(page) => commit({ ...filters, page })}
                />
              </>
            ) : (
              <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-solid border-[#E5E7EB] bg-white px-8 py-12 text-center">
                <span
                  aria-hidden
                  className="grid size-16 place-items-center rounded-full bg-brand-soft text-2xl text-brand"
                >
                  <SearchOutlined />
                </span>
                <p className="m-0 text-base font-medium">
                  {t("noJobsMatchYourFiltersTryRemovingSome")}
                </p>
                <Button onClick={clear}>{t("clearAll")}</Button>
              </div>
            )}
          </div>
        </section>
      </main>
    </ConfigProvider>
  );
}
