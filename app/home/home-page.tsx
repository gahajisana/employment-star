import {
  ArrowRightOutlined,
  CaretRightOutlined,
  PauseOutlined,
  FileTextOutlined,
  LineChartOutlined,
  ReadOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { Button, ConfigProvider, Empty, Layout, Select } from "antd";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Link,
  useFetcher,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";

import type { HiringCompany } from "../companies/catalog.server";
import { formatListingCount } from "../companies/format";
import { CountHeading, ListingGrid } from "../components/listing";
import { useLang, useT } from "../i18n";
import { CompanyLogo } from "../jobs/company-logo";
import { JobCard } from "../jobs/job-card";
import { HOME_JOBS_ID, jobDetailLink } from "../jobs/links";
import type { HomeCatalog } from "./catalog.server";
import { readFilters, writeFilters, type HomeFilters } from "./search";
import { KeywordSearch, SearchForm } from "./search-form";
import { HOME_THEME } from "./theme";
import "./home.css";

/**
 * Soft card themes (paper, ink, dot texture, accent, button) for the
 * feature cards.
 */
const THEMES = [
  {
    bg: "#e3efff",
    fg: "#0b1f4d",
    dot: "rgba(37,99,235,.35)",
    line: "#d0e2ff",
    ink: "#1e3a8a",
    btn: "#1e3a8a",
    btnFg: "#fff",
  },
  {
    bg: "#ffe7e2",
    fg: "#450a0a",
    dot: "rgba(239,59,45,.35)",
    line: "#ffd5cd",
    ink: "#c62a1e",
    btn: "#450a0a",
    btnFg: "#fff",
  },
  {
    bg: "#dff5ea",
    fg: "#052e16",
    dot: "rgba(21,128,61,.35)",
    line: "#c8ebd8",
    ink: "#15803d",
    btn: "#052e16",
    btnFg: "#fff",
  },
  {
    bg: "#0f1b3d",
    fg: "#ffffff",
    dot: "rgba(96,140,255,.55)",
    line: "#0f1b3d",
    ink: "#1d4ed8",
    btn: "#ffffff",
    btnFg: "#0f1b3d",
  },
  {
    bg: "#fff4dc",
    fg: "#422006",
    dot: "rgba(161,98,7,.35)",
    line: "#f6e6bf",
    ink: "#a16207",
    btn: "#422006",
    btnFg: "#fff",
  },
  {
    bg: "#ece6ff",
    fg: "#1e1b4b",
    dot: "rgba(109,40,217,.35)",
    line: "#ddd3ff",
    ink: "#6d28d9",
    btn: "#1e1b4b",
    btnFg: "#fff",
  },
] as const;
type Theme = (typeof THEMES)[number];

/** Colours of a theme, as inline style. */
const paper = (theme: Theme): CSSProperties => ({
  backgroundColor: theme.bg,
  color: theme.fg,
  borderColor: theme.line,
});
// A soft solid band in the theme's tint (no dot texture).
const dots = (theme: Theme): CSSProperties => ({
  backgroundColor: theme.dot,
  opacity: 0.35,
});

const FEATURES = [
  {
    title: "smartMatching",
    description: "openingsMatchedToYourCvAndPreferences",
    icon: <ThunderboltOutlined />,
  },
  {
    title: "cvEditing",
    description: "buildYourCvOnceAndUseItForEveryApplication",
    icon: <FileTextOutlined />,
  },
  {
    title: "careerClasses",
    description: "prepareForCvReviewsInterviewsAndTechnicalTests",
    icon: <ReadOutlined />,
  },
  {
    title: "digitalGrowthRecord",
    description: "seeYourApplicationHistoryAndCareerProgress",
    icon: <LineChartOutlined />,
  },
] as const;

/**
 * Companies hiring, as a slowly sliding strip (pausable; still for reduced
 * motion). Each card opens the company profile.
 */
function CompanyStrip({
  companies,
  moving,
}: {
  companies: readonly HiringCompany[];
  moving: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const [paused, setPaused] = useState(false);
  const item = (company: HiringCompany) => (
    <Link
      key={company.id}
      to={`/${lang}/companies/${company.id}`}
      data-employer
      aria-label={company.name}
      className="group flex h-[88px] flex-none items-center gap-3 border-0 border-r border-solid border-[#DFE3EA] px-8 whitespace-nowrap text-ink no-underline"
    >
      <CompanyLogo company={company} />
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold group-hover:text-brand">
          {company.name}
        </span>
        <span className="text-[13px] text-[#64748B]">
          {formatListingCount(company.jobCount, lang)}
        </span>
      </span>
    </Link>
  );

  return (
    <section
      role="region"
      aria-labelledby="home-employers-title"
      data-reveal
      className="flex items-stretch border-0 border-y border-solid border-[#E6E8EE] bg-[#F6F8FC]"
    >
      <div className="z-10 flex flex-none flex-col justify-center gap-1 border-0 border-r border-solid border-[#DFE3EA] bg-[#F6F8FC] px-gutter py-3">
        <h2
          id="home-employers-title"
          className="m-0 text-[11px] font-bold tracking-[0.12em] text-ink uppercase"
        >
          {t("hiringCompanies")}
        </h2>
        <Link
          to={`/${lang}/companies`}
          className="text-[13px] font-semibold text-brand no-underline hover:underline"
        >
          {t("viewAll")}
        </Link>
      </div>
      {companies.length === 0 ? (
        <p className="m-0 flex items-center px-8 text-sm text-[#64748B]">
          {t("noCompaniesMatchYourSearch")}
        </p>
      ) : moving ? (
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <div
            className="home-belt flex w-max"
            style={{ animationPlayState: paused ? "paused" : "running" }}
          >
            <div className="flex">{companies.map(item)}</div>
            {/* Second copy only closes the loop. */}
            <div className="flex" aria-hidden inert>
              {companies.map(item)}
            </div>
          </div>
          <button
            type="button"
            aria-label={t(paused ? "play" : "pause")}
            onClick={() => setPaused(!paused)}
            className="absolute top-1/2 right-4 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-solid border-[#E6E8EE] bg-white text-xs text-ink"
          >
            {paused ? <CaretRightOutlined /> : <PauseOutlined />}
          </button>
        </div>
      ) : (
        <div className="flex min-w-0 flex-1 flex-wrap">
          {companies.map(item)}
        </div>
      )}
    </section>
  );
}

interface HomePageProps {
  catalog: HomeCatalog;
  title: string;
  /** Second line of the headline, set in the italic serif. */
  titleAccent?: string;
  /** Small note above the headline. */
  eyebrow?: ReactNode;
  subtitle?: string;
  intro?: ReactNode;
  dashboard?: ReactNode;
  outro?: ReactNode;
}

export function HomePage({
  catalog,
  title,
  titleAccent,
  eyebrow,
  subtitle,
  intro,
  dashboard,
  outro,
}: HomePageProps) {
  const t = useT();
  const lang = useLang();
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const [resetKey, setResetKey] = useState(0);
  const navigate = useNavigate();

  // Filters skip the page loader so the URL updates at once; fetch the
  // matching catalog from this route instead.
  const fetcher = useFetcher<{ catalog: HomeCatalog }>();
  const { load } = fetcher;
  const firstSearch = useRef<string | null>(search);
  useEffect(() => {
    if (search === firstSearch.current) return;
    firstSearch.current = null;
    const query = new URLSearchParams(search);
    query.set("index", "");
    void load(`${pathname}?${query}`);
  }, [pathname, search, load]);
  const { jobs, companies } = fetcher.data?.catalog ?? catalog;
  const searching = !!(
    filters.keyword ||
    filters.province ||
    filters.education ||
    filters.jobTypes.length ||
    filters.workType ||
    filters.language ||
    filters.salaryMin !== null ||
    filters.salaryMax !== null
  );

  const commit = (next: HomeFilters) => {
    setParams(writeFilters(next, params), { preventScrollReset: true });
  };
  const update = (patch: Partial<HomeFilters>) => {
    commit({ ...filters, ...patch, page: 1, employerPage: 1 });
  };
  const clear = () => {
    setResetKey((value) => value + 1);
    commit(readFilters(new URLSearchParams()));
  };
  const mid = (FEATURES.length - 1) / 2;

  return (
    <ConfigProvider theme={HOME_THEME}>
      <Layout className="home-page">
        <Layout.Content>
          <section
            className="home-hero hero-wash relative isolate overflow-x-clip"
            aria-labelledby="home-title"
          >
            <div
              // Members get a shorter hero: the dashboard is the point.
              className={`mx-auto flex max-w-[980px] flex-col items-center px-gutter text-center ${
                dashboard
                  ? "pt-8 pb-10"
                  : searching
                    ? "py-10"
                    : "pt-16 pb-16 md:pt-20"
              }`}
            >
              {eyebrow && !searching && (
                <p className="intro m-0 mb-5 inline-flex items-center gap-2 rounded-full border border-solid border-[#E2E8F0] bg-white px-3 py-1 text-[13px] text-[#475569]">
                  <span
                    aria-hidden
                    className="size-[7px] rounded-full bg-[#15803D]"
                  />
                  {eyebrow}
                </p>
              )}
              <h1
                id="home-title"
                className={`intro m-0 font-[family-name:var(--font-display)] font-bold tracking-[-0.035em] text-balance [--d:80ms] ${
                  searching || dashboard
                    ? "text-[clamp(28px,3.4vw,40px)] leading-[1.15]"
                    : "text-[clamp(36px,4.6vw,60px)] leading-[1.05]"
                }`}
              >
                {title}
                {titleAccent && !searching && (
                  <>
                    <br />
                    <span className="home-serif text-[1.2em] text-brand">
                      {titleAccent}
                    </span>
                  </>
                )}
              </h1>
              {subtitle && (
                <p className="intro m-0 mt-5 max-w-[56ch] text-base leading-relaxed text-[#475569] [--d:160ms] md:text-[17px]">
                  {subtitle}
                </p>
              )}
              <div
                className={`intro flex w-full justify-center [--d:240ms] ${dashboard ? "mt-6" : "mt-8"}`}
              >
                {dashboard ? (
                  // Members search the full listing; Home stays a dashboard.
                  <div className="home-search">
                    <KeywordSearch
                      keyword=""
                      onSearch={(keyword) => {
                        if (keyword)
                          void navigate(
                            `/${lang}/jobs?${new URLSearchParams({ q: keyword })}`,
                          );
                      }}
                    />
                  </div>
                ) : (
                  <SearchForm
                    filters={filters}
                    resetKey={resetKey}
                    onChange={update}
                    onClear={clear}
                  />
                )}
              </div>
            </div>
          </section>

          {dashboard && !searching ? (
            dashboard
          ) : (
            <>
              <CompanyStrip
                companies={companies}
                moving={!dashboard || !searching}
              />

              <section
                id={HOME_JOBS_ID}
                role="region"
                aria-labelledby="home-jobs-title"
                className="page-wrap scroll-mt-24 px-gutter py-16 md:py-20"
              >
                <div
                  data-reveal
                  className="mb-6 flex flex-wrap items-end justify-between gap-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <h2
                      id="home-jobs-title"
                      className="m-0 font-[family-name:var(--font-display)] text-[clamp(28px,3vw,36px)] font-bold tracking-[-0.02em]"
                    >
                      {t(searching ? "searchResults" : "latestJobs")}
                    </h2>
                    <span
                      role="status"
                      aria-live="polite"
                      className="text-sm text-[#64748B]"
                    >
                      <CountHeading
                        total={jobs.total}
                        one="countJobFound"
                        many="countJobsFound"
                      />
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Select
                      size="small"
                      aria-label={t("sortBy")}
                      value={filters.sort}
                      options={[
                        { value: "newest", label: t("newest") },
                        { value: "highestSalary", label: t("highestSalary") },
                      ]}
                      onChange={(sort) => update({ sort })}
                    />
                    {/* Home shows a short list; the full listing keeps the search. */}
                    <Link
                      to={`/${lang}/jobs${search}`}
                      className="flex items-center gap-1.5 text-sm font-semibold text-brand no-underline hover:underline"
                    >
                      {t("viewAll")}
                      <ArrowRightOutlined aria-hidden className="text-xs" />
                    </Link>
                  </div>
                </div>

                {jobs.items.length ? (
                  <ListingGrid dim={fetcher.state === "loading"}>
                    {jobs.items.map((job, i) => (
                      <li
                        key={job.id}
                        data-job-row
                        data-reveal
                        style={{ "--d": `${i * 80}ms` } as CSSProperties}
                      >
                        <JobCard
                          job={job}
                          to={jobDetailLink(lang, job.id, search)}
                        />
                      </li>
                    ))}
                  </ListingGrid>
                ) : (
                  <Empty
                    description={t("noJobsMatchYourFiltersTryRemovingSome")}
                  >
                    <Button onClick={clear}>{t("clearAll")}</Button>
                  </Empty>
                )}
              </section>
            </>
          )}

          {!dashboard && (
            <section
              aria-labelledby="home-features-title"
              className="overflow-hidden border-0 border-t border-solid border-[#EEF0F5] bg-[#F6F8FC]"
            >
              <div className="page-wrap px-gutter py-20">
                <div
                  data-reveal
                  className="flex flex-col items-center gap-3 text-center"
                >
                  <span className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
                    {t("whyEmploymentStar")}
                  </span>
                  <h2
                    id="home-features-title"
                    className="m-0 font-[family-name:var(--font-display)] text-[clamp(28px,3vw,40px)] font-bold tracking-[-0.03em] text-balance"
                  >
                    {t("moreThanAListOfOpenings")}
                  </h2>
                </div>
                {/* A fan of themed cards; hovering one straightens it. */}
                <div
                  data-reveal
                  className="flex flex-wrap justify-center gap-5 pt-14 [--d:120ms] lg:flex-nowrap lg:gap-0"
                >
                  {FEATURES.map((feature, i) => {
                    const theme = THEMES[[0, 3, 2, 5][i]];
                    const off = i - mid;
                    return (
                      <article
                        key={feature.title}
                        className="home-fan relative flex h-[270px] w-[240px] flex-none flex-col overflow-hidden rounded-[22px] border border-solid text-center lg:-mx-2"
                        style={
                          {
                            ...paper(theme),
                            "--r": `${(off * 3).toFixed(1)}deg`,
                            "--y": `${Math.round(Math.abs(off) * 12)}px`,
                            zIndex: 10 - Math.round(Math.abs(off) * 2),
                          } as CSSProperties
                        }
                      >
                        <span className="h-24 flex-none" style={dots(theme)} />
                        <span
                          aria-hidden
                          className="mx-auto -mt-[30px] grid h-[60px] w-[60px] place-items-center rounded-full bg-white text-2xl shadow-[0_6px_14px_-8px_rgba(15,23,42,0.4)]"
                          style={{ color: theme.ink }}
                        >
                          {feature.icon}
                        </span>
                        <span className="flex flex-1 flex-col items-center gap-2 px-5 pt-4 pb-5">
                          <h3 className="m-0 text-lg leading-tight font-bold">
                            {t(feature.title)}
                          </h3>
                          <span className="text-[13px] leading-relaxed opacity-75">
                            {t(feature.description)}
                          </span>
                        </span>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
          {!searching && intro}
          {outro}
        </Layout.Content>
      </Layout>
    </ConfigProvider>
  );
}
