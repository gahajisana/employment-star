import {
  ArrowRightOutlined,
  FileTextOutlined,
  LineChartOutlined,
  PauseOutlined,
  CaretRightOutlined,
  ReadOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { Button, ConfigProvider, Empty, Layout, Select } from "antd";
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
  useViewTransitionState,
} from "react-router";

import { type Lang, LOCALES, useLang, useT } from "../i18n";
import { HOME_JOBS_ID, jobDetailLink } from "../jobs/links";
import {
  DEMO_EMPLOYERS,
  DEMO_JOBS,
  type DemoEmployer,
  type DemoJob,
} from "./demo";
import { PreviewDrawer, type HomePreview } from "./preview-drawer";
import {
  filterEmployers,
  filterJobs,
  formatPosted,
  readFilters,
  writeFilters,
  type HomeFilters,
} from "./search";
import { SearchForm } from "./search-form";
import { HOME_THEME } from "./theme";
import "./home.css";

const HOME_JOB_COUNT = 6;

/**
 * Soft card themes (paper, ink, dot texture, accent, button). Each company
 * keeps the same theme everywhere, so its cards are recognisable.
 */
const THEMES = [
  {
    bg: "#e3efff",
    fg: "#0b1f4d",
    dot: "rgba(37,99,235,.35)",
    line: "#d0e2ff",
    ink: "#1d4ed8",
    btn: "#2563eb",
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

const themeFor = (key: string): Theme =>
  THEMES[[...key].reduce((sum, c) => sum + c.charCodeAt(0), 0) % THEMES.length];

/** Dot texture + colours of a theme, as inline style. */
const paper = (theme: Theme): CSSProperties => ({
  backgroundColor: theme.bg,
  color: theme.fg,
  borderColor: theme.line,
});
const dots = (theme: Theme): CSSProperties => ({
  backgroundImage: `radial-gradient(${theme.dot} 1.6px, transparent 1.8px)`,
  backgroundSize: "9px 9px",
});

const initials = (name: string) =>
  name
    .replace(/^PT\.?\s+/, "")
    .slice(0, 2)
    .toUpperCase();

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

/** Card-sized salary: "Rp 7 jt – 10 jt" instead of the full figures. */
function shortSalary(job: DemoJob, lang: Lang, negotiable: string) {
  const { salaryMin: min, salaryMax: max } = job;
  if (min === null && max === null) return negotiable;
  const c = new Intl.NumberFormat(LOCALES[lang], {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format;
  if (min !== null && max !== null && min !== max)
    return `Rp ${c(min)} – ${c(max)}`;
  return `Rp ${c((min ?? max)!)}`;
}

/** One job in the list: opens the job; hovering or focusing previews it. */
function JobRow({
  job,
  search,
  active,
  onPreview,
}: {
  job: DemoJob;
  search: string;
  active: boolean;
  onPreview: () => void;
}) {
  const lang = useLang();
  const t = useT();
  const to = jobDetailLink(lang, job.id, search);
  // Only the clicked row carries the name, so it alone morphs into the page.
  const morphing = useViewTransitionState(to);
  const theme = themeFor(job.companyName);

  return (
    <Link
      to={to}
      viewTransition
      data-job-row
      aria-label={job.title}
      onMouseEnter={onPreview}
      onFocus={onPreview}
      style={{ viewTransitionName: morphing ? "job-card" : undefined }}
      className={`grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-4 border-0 border-b border-l-[3px] border-solid border-b-[#EEF0F5] px-5 py-4 text-ink no-underline transition-colors last:border-b-0 hover:bg-[#F6F8FC] active:scale-[0.99] ${
        active ? "border-l-brand bg-[#F6F8FC]" : "border-l-transparent bg-white"
      }`}
    >
      <span
        aria-hidden
        className="grid h-11 w-11 place-items-center rounded-full text-[13px] font-bold"
        style={{ backgroundColor: theme.bg, color: theme.ink }}
      >
        {initials(job.companyName)}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-base font-semibold">{job.title}</span>
        <span className="truncate text-[13px] text-[#64748B]">
          {job.companyName} · {job.city}
        </span>
      </span>
      <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
        {shortSalary(job, lang, t("negotiable"))}
      </span>
    </Link>
  );
}

/** Themed preview of the job under the pointer. */
function JobPreview({ job, search }: { job: DemoJob; search: string }) {
  const lang = useLang();
  const t = useT();
  const theme = themeFor(job.companyName);
  const chips = [
    job.city,
    t(job.workType),
    t(job.jobType),
    job.languages.map((l) => l.toUpperCase()).join(" / "),
  ];

  return (
    <aside
      aria-label={job.title}
      className="sticky top-24 overflow-hidden rounded-[22px] border border-solid"
      style={paper(theme)}
    >
      <div className="h-24" style={dots(theme)} />
      <div className="flex flex-col gap-4 px-7 pb-7">
        <span
          aria-hidden
          className="-mt-8 grid h-16 w-16 place-items-center rounded-full bg-white text-base font-extrabold shadow-[0_6px_14px_-8px_rgba(15,23,42,0.4)]"
          style={{ color: theme.ink }}
        >
          {initials(job.companyName)}
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-[0.1em] uppercase opacity-70">
            {job.companyName} · {formatPosted(job.postedDaysAgo, lang)}
          </span>
          <span className="font-[family-name:var(--font-display)] text-[26px] leading-tight font-bold tracking-[-0.01em]">
            {job.title}
          </span>
        </div>
        <span className="home-serif text-[38px] leading-none">
          {shortSalary(job, lang, t("negotiable"))}
          {job.salaryMin !== null && (
            <span className="font-sans text-sm not-italic opacity-70">
              {" "}
              / {t("perMonth").toLowerCase()}
            </span>
          )}
        </span>
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {chips.map((chip) => (
            <li
              key={chip}
              className="rounded-full bg-white/75 px-3 py-1.5 text-xs font-semibold text-ink"
            >
              {chip}
            </li>
          ))}
        </ul>
        <Link
          to={jobDetailLink(lang, job.id, search)}
          className="press rounded-full py-3.5 text-center text-[15px] font-semibold no-underline"
          style={{ backgroundColor: theme.btn, color: theme.btnFg }}
        >
          {t("viewDetails")}
        </Link>
      </div>
    </aside>
  );
}

/**
 * Companies hiring, as a slowly sliding strip (pausable; still for reduced
 * motion). Each name opens the company preview. While searching, the
 * matches sit still instead.
 */
function CompanyStrip({
  employers,
  moving,
  onOpen,
}: {
  employers: readonly DemoEmployer[];
  moving: boolean;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const lang = useLang();
  const [paused, setPaused] = useState(false);
  const item = (employer: DemoEmployer) => (
    <button
      key={employer.id}
      type="button"
      data-employer
      aria-label={employer.name}
      onClick={() => onOpen(employer.id)}
      className="flex h-[88px] flex-none cursor-pointer items-center gap-3 border-0 border-r border-solid border-[#DFE3EA] bg-transparent px-10 whitespace-nowrap text-[#8A94A6] transition-colors hover:text-ink"
    >
      <span
        aria-hidden
        className="grid h-8 w-8 place-items-center rounded-lg border-2 border-solid border-current text-xs font-extrabold"
      >
        {employer.initials.slice(0, 1)}
      </span>
      <span className="font-[family-name:var(--font-display)] text-xl font-bold tracking-[-0.02em]">
        {employer.name.replace(/^PT\.?\s+/, "")}
      </span>
    </button>
  );

  return (
    <section
      role="region"
      aria-labelledby="home-employers-title"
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
      {employers.length === 0 ? (
        <p className="m-0 flex items-center px-8 text-sm text-[#64748B]">
          {t("noCompaniesMatchYourSearch")}
        </p>
      ) : moving ? (
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <div
            className="home-belt flex w-max"
            style={{ animationPlayState: paused ? "paused" : "running" }}
          >
            <div className="flex">{employers.map(item)}</div>
            {/* Second copy only closes the loop. */}
            <div className="flex" aria-hidden inert>
              {employers.map(item)}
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
          {employers.map(item)}
        </div>
      )}
    </section>
  );
}

interface HomePageProps {
  title: string;
  /** Second line of the guest headline, set in the italic serif. */
  titleAccent?: string;
  subtitle: string;
  intro?: ReactNode;
  dashboard?: ReactNode;
  outro?: ReactNode;
}

export function HomePage({
  title,
  titleAccent,
  subtitle,
  intro,
  dashboard,
  outro,
}: HomePageProps) {
  const t = useT();
  const lang = useLang();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const [resetKey, setResetKey] = useState(0);
  const [preview, setPreview] = useState<HomePreview | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const jobs = filterJobs(DEMO_JOBS, filters);
  const employers = filterEmployers(DEMO_EMPLOYERS, filters.keyword);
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
  const openEmployer = (id: string) => {
    const employer = DEMO_EMPLOYERS.find((item) => item.id === id);
    if (employer) setPreview({ kind: "employer", item: employer });
  };
  // Home shows a short list; "View all" opens the full listing.
  const shownJobs = searching ? jobs : jobs.slice(0, HOME_JOB_COUNT);
  const activeJob =
    shownJobs.find((job) => job.id === activeId) ?? shownJobs[0];
  const mid = (FEATURES.length - 1) / 2;

  return (
    <ConfigProvider theme={HOME_THEME}>
      <Layout className="home-page">
        <Layout.Content>
          <section
            className="home-hero relative isolate overflow-hidden"
            aria-labelledby="home-title"
          >
            {/* Soft light in the logo's blue and red, fading to white. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-20"
              style={{
                background:
                  "radial-gradient(45% 70% at 12% 10%, #DCE8FF 0%, transparent 70%), radial-gradient(40% 60% at 90% 15%, #FFE4DF 0%, transparent 70%), radial-gradient(50% 60% at 50% 100%, #EAF1FF 0%, transparent 75%), #FFFFFF",
              }}
            />
            {/* Dot field, faded out behind the headline. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,transparent_30%,black_90%)]"
              style={{
                backgroundImage:
                  "radial-gradient(#DFE5F1 1.2px, transparent 1.4px)",
                backgroundSize: "22px 22px",
              }}
            />
            <div
              className={`mx-auto flex max-w-[980px] flex-col items-center px-gutter text-center ${
                searching ? "py-10" : "pt-16 pb-16 md:pt-20"
              }`}
            >
              <h1
                id="home-title"
                className={`intro m-0 font-[family-name:var(--font-display)] font-bold tracking-[-0.035em] text-balance [--d:80ms] ${
                  searching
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
              <p className="intro m-0 mt-5 max-w-[56ch] text-base leading-relaxed text-[#475569] [--d:160ms] md:text-[17px]">
                {subtitle}
              </p>
              <div className="intro mt-8 flex w-full justify-center [--d:240ms]">
                <SearchForm
                  filters={filters}
                  resetKey={resetKey}
                  onChange={update}
                  onClear={clear}
                />
              </div>
            </div>
          </section>

          {dashboard && !searching ? (
            dashboard
          ) : (
            <>
              <CompanyStrip
                employers={employers}
                moving={!searching}
                onOpen={openEmployer}
              />

              <section
                id={HOME_JOBS_ID}
                role="region"
                aria-labelledby="home-jobs-title"
                className="page-wrap scroll-mt-24 px-gutter py-16 md:py-20"
              >
                <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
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
                      {t(
                        jobs.length === 1 ? "countJobFound" : "countJobsFound",
                        {
                          count: new Intl.NumberFormat(LOCALES[lang]).format(
                            jobs.length,
                          ),
                        },
                      )}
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
                    {!searching && (
                      <Link
                        to={`/${lang}/jobs${search}`}
                        className="flex items-center gap-1.5 text-sm font-semibold text-brand no-underline hover:underline"
                      >
                        {t("viewAll")}
                        <ArrowRightOutlined aria-hidden className="text-xs" />
                      </Link>
                    )}
                  </div>
                </div>

                {activeJob ? (
                  <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <div className="flex flex-col overflow-hidden rounded-2xl border border-solid border-[#E6E8EE]">
                      {shownJobs.map((job) => (
                        <JobRow
                          key={job.id}
                          job={job}
                          search={search}
                          active={job.id === activeJob.id}
                          onPreview={() => setActiveId(job.id)}
                        />
                      ))}
                    </div>
                    <div className="hidden lg:block">
                      <JobPreview job={activeJob} search={search} />
                    </div>
                  </div>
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
                <div className="flex flex-col items-center gap-3 text-center">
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
                <div className="flex flex-wrap justify-center gap-5 pt-14 lg:flex-nowrap lg:gap-0">
                  {FEATURES.map((feature, i) => {
                    const theme = THEMES[[0, 3, 2, 5][i]];
                    const off = i - mid;
                    return (
                      <button
                        key={feature.title}
                        type="button"
                        aria-label={t(feature.title)}
                        onClick={() => {
                          if (feature.title === "cvEditing") {
                            navigate(`/${lang}/profile`);
                          } else {
                            setPreview({
                              kind: "feature",
                              title: feature.title,
                              description: feature.description,
                            });
                          }
                        }}
                        className="home-fan relative flex h-[300px] w-[240px] flex-none cursor-pointer flex-col overflow-hidden rounded-[22px] border border-solid p-0 text-center font-[inherit] lg:-mx-2"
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
                          <span className="text-lg leading-tight font-bold">
                            {t(feature.title)}
                          </span>
                          <span className="text-[13px] leading-relaxed opacity-75">
                            {t(feature.description)}
                          </span>
                          <span className="mt-auto flex items-center gap-1.5 text-[13px] font-semibold">
                            {t("learnMore")}
                            <ArrowRightOutlined aria-hidden />
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
          {!searching && intro}
          {outro}
        </Layout.Content>
        <PreviewDrawer preview={preview} onClose={() => setPreview(null)} />
      </Layout>
    </ConfigProvider>
  );
}
