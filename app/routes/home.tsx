import { env } from "cloudflare:workers";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useState, type CSSProperties } from "react";
import { Link, useLoaderData, useLocation } from "react-router";

import { listClasses } from "../classes/classes.server";
import { CATEGORY } from "../classes/category";
import { toneFor } from "../components/tones";
import { DEMO_JOBS, type DemoJob } from "../data/home-demo";
import { HomePage } from "../home/home-page";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  type MessageKey,
  translate,
  useLang,
  useT,
} from "../i18n";
import { createDb } from "../db/index.server";
import { getCurrentUser } from "../lib/auth/session.server";
import { HOME_JOBS_ID, jobDetailLink } from "../jobs/links";
import { useSessionEmail } from "../lib/auth/use-session-email";
import {
  APPLY_THRESHOLD,
  canApply,
  completeness,
  type CompletenessPart,
  WEIGHTS,
} from "../resume/completeness";
import { MatchList } from "../matching/match-list";
import { getRecommendations } from "../matching/recommendations.server";
import { getResume } from "../resume/resume.server";
import type { Route } from "./+types/home";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [
    { title: `${translate(lang, "home")} | Employment Star` },
    {
      name: "description",
      content: translate(lang, "findTheJobThatFitsYourNextStep"),
    },
  ];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await getCurrentUser(request, env);
  if (!user) return { resume: null, recommendations: null, courses: null };
  const db = createDb(env.DB);
  const [{ content, jobIntention }, recommendations, classes] =
    await Promise.all([
      getResume(db, user.id),
      getRecommendations(db, user.id),
      listClasses(
        db,
        user.id,
        isLang(params.lang) ? params.lang : DEFAULT_LANG,
      ),
    ]);
  const { percent, missing } = completeness(content, jobIntention);
  return {
    resume: { percent, missing, province: jobIntention?.province ?? null },
    recommendations,
    courses: classes.slice(0, 3),
  };
}

// Home filters are client-side: skip the loader on filter-only URL changes.
export { shouldRevalidate } from "./lang-layout";

const LANGUAGES = { en: "english", id: "indonesian" } as const;

const container = "page-wrap px-gutter";
const card = "rounded-2xl border border-solid border-[#E8ECF2] bg-white";
const darkButton =
  "rounded-full bg-brand px-5 py-2.5 text-center text-sm font-semibold text-white no-underline hover:bg-brand-dark";

const monogram = (name: string) => name.replace(/^PT\s+/, "")[0];

function Lock({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
    >
      <path d="M10 2a4 4 0 00-4 4v2H5a1 1 0 00-1 1v8a1 1 0 001 1h10a1 1 0 001-1V9a1 1 0 00-1-1h-1V6a4 4 0 00-4-4zm2 6V6a2 2 0 10-4 0v2h4z" />
    </svg>
  );
}

function SectionHeading({ title, to }: { title: string; to?: string }) {
  const t = useT();
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <h2 className="m-0 text-2xl leading-tight font-bold tracking-[-0.02em] md:text-[30px]">
        {title}
      </h2>
      {to && (
        <Link
          to={to}
          className="flex-none rounded-full border border-solid border-[#D6DEEA] bg-white px-5 py-2 text-sm font-bold text-ink no-underline hover:border-brand hover:text-brand"
        >
          {t("viewAll")}
        </Link>
      )}
    </div>
  );
}

function useFormat() {
  const t = useT();
  const lang = useLang();
  const money = new Intl.NumberFormat(LOCALES[lang], {
    style: "currency",
    currency: "IDR",
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return {
    salary: (job: DemoJob) =>
      job.salaryMin === null || job.salaryMax === null
        ? t("negotiable")
        : `${money.format(job.salaryMin)} – ${money.format(job.salaryMax)}`,
    posted: (days: number) =>
      days === 0
        ? t("today")
        : days === 1
          ? t("yesterday")
          : `${days} ${t("daysAgo")}`,
  };
}

function JobList({ jobs }: { jobs: DemoJob[] }) {
  const t = useT();
  const lang = useLang();
  const { search } = useLocation();
  const { salary, posted } = useFormat();
  return (
    <ul className={`m-0 list-none overflow-hidden p-0 ${card}`}>
      {jobs.map((job) => (
        <li
          key={job.id}
          className="border-0 border-b border-solid border-[#F1F2F4] last:border-b-0"
        >
          <Link
            to={jobDetailLink(lang, job.id, search)}
            className="group grid grid-cols-[48px_1fr] items-center gap-x-4 gap-y-3 px-5 py-5 text-ink no-underline transition-colors hover:bg-page md:grid-cols-[48px_1fr_auto] md:px-7"
          >
            <span
              aria-hidden
              className={`flex h-12 w-12 items-center justify-center rounded-lg text-lg font-bold transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${toneFor(job.company)}`}
            >
              {monogram(job.company)}
            </span>
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[17px] font-semibold group-hover:text-brand">
                {job.title}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6B7280]">
                <span className="font-semibold text-[#374151]">
                  {job.company}
                </span>
                <span>{job.city}</span>
                <span>{t(job.remote ? "remote" : "onSite")}</span>
                <span>{t(job.jobType)}</span>
                <span>{t(LANGUAGES[job.language])}</span>
              </span>
            </span>
            <span className="col-start-2 flex flex-col md:col-start-auto md:items-end">
              <span
                className={`text-lg font-semibold tracking-tight tabular-nums ${
                  job.salaryMin === null ? "text-[#6B7280]" : ""
                }`}
              >
                {salary(job)}
              </span>
              <span className="text-xs text-[#6B7280]">
                {job.salaryMin !== null && `${t("perMonth")}, `}
                {posted(job.postedDaysAgo).toLowerCase()}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const t = useT();
  const email = useSessionEmail();
  return email ? (
    <HomePage
      title={t("letSLandYourNextRole")}
      subtitle={t("jobsPickedFromYourResumeAndJobIntention")}
      dashboard={<MemberDashboard />}
    />
  ) : (
    <HomePage
      title={t("yourNextCareerStep")}
      titleAccent={t("startsHere")}
      subtitle={t(
        "openingsFromVerifiedEmployersWithSalariesClearlyListedBuildYourCvOnceThenApplyAndTrackEverythingInOnePlace",
      )}
      intro={<HowItWorks />}
      outro={<GuestLoginCall />}
    />
  );
}

/** Four steps on one line; hovering or clicking a step fills the line to it. */
function HowItWorks() {
  const t = useT();
  const lang = useLang();
  const [active, setActive] = useState(0);
  const steps: { title: MessageKey; text: string }[] = [
    {
      title: "logInWithYourEmail",
      text: t("weSendA6DigitCodeNoPasswordNeeded"),
    },
    {
      title: "completeYourResume",
      text: t("completeAtLeastPercentOfYourResumeToApply", {
        percent: APPLY_THRESHOLD,
      }),
    },
    { title: "smartMatching", text: t("recommendedFromYourResume") },
    {
      title: "applyAndTrack",
      text: t("everyApplicationShowsUpInMessagesAndYourGrowthRecord"),
    },
  ];

  return (
    <section className={`${container} py-20`}>
      <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <span className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
            {t("howItWorks")}
          </span>
          <h2 className="m-0 font-[family-name:var(--font-display)] text-[clamp(28px,3vw,44px)] leading-[1.08] font-bold tracking-[-0.03em]">
            {t("fourStepsToYourInterview")}
          </h2>
        </div>
        <Link
          to={`/${lang}/login`}
          className="press inline-flex items-center gap-2 rounded-full bg-navy px-6 py-3 text-sm font-semibold text-white no-underline hover:bg-brand"
        >
          {t("getStarted")}
          <ArrowRightOutlined aria-hidden className="text-xs" />
        </Link>
      </div>
      <div className="relative">
        {/* Track, then the filled part up to the chosen step (desktop only). */}
        <span
          aria-hidden
          className="absolute top-[22px] right-[22px] left-[22px] hidden h-0.5 bg-[#E2E6EE] md:block"
        />
        <span
          aria-hidden
          className="absolute top-[22px] left-[22px] hidden h-0.5 bg-brand transition-[width] duration-500 ease-out md:block"
          style={{
            width: `calc((100% - 44px) * ${active / (steps.length - 1)})`,
          }}
        />
        <ol className="relative m-0 grid list-none gap-8 p-0 sm:grid-cols-2 md:grid-cols-4">
          {steps.map(({ title, text }, i) => (
            <li key={title}>
              <button
                type="button"
                aria-pressed={i === active}
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
                className="flex cursor-pointer flex-col items-start gap-3 border-0 bg-transparent p-0 text-left font-[inherit] text-ink"
              >
                <span
                  className={`grid h-11 w-11 place-items-center rounded-full border-2 border-solid text-sm font-bold transition-colors duration-300 ${
                    i <= active
                      ? "border-brand bg-brand text-white"
                      : "border-[#D9DEE8] bg-white text-[#64748B]"
                  }`}
                >
                  {i + 1}
                </span>
                <span
                  className={`font-[family-name:var(--font-display)] text-xl font-bold ${
                    i === active ? "text-ink" : "text-[#475569]"
                  }`}
                >
                  {t(title)}
                </span>
                <span className="max-w-[30ch] text-sm leading-relaxed text-[#64748B]">
                  {text}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function GuestLoginCall() {
  const t = useT();
  const lang = useLang();
  return (
    <section className={`${container} pb-24`}>
      <div className="flex flex-col items-center gap-4 rounded-3xl bg-navy px-8 py-16 text-center text-white">
        <img src="/logo.png" alt="" className="h-12 w-12" />
        <h2 className="m-0 max-w-[24ch] font-[family-name:var(--font-display)] text-[clamp(28px,3vw,40px)] leading-[1.1] font-bold tracking-[-0.03em] text-balance">
          {t("readyToTakeTheNextStep")}
        </h2>
        <p className="m-0 max-w-[48ch] text-[#C7D0E3]">
          {t(
            "signInWithYourEmailToSaveOpeningsCompleteYourCvAndTrackApplicationsYourAccountIsCreatedAutomatically",
          )}
        </p>
        <Link
          to={`/${lang}/login`}
          className="press mt-2 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-[15px] font-bold text-navy no-underline hover:bg-brand-soft"
        >
          {t("logIn")}
          <ArrowRightOutlined aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/**
 * Signed-in Home, built around the product loop: résumé to 70%, apply,
 * track (report §2), then matched jobs and classes that close skill gaps.
 */
function MemberDashboard() {
  const t = useT();
  const lang = useLang();
  const base = `/${lang}`;

  const { resume, recommendations, courses } = useLoaderData<typeof loader>();
  const percent = resume?.percent ?? 0;
  const ready = canApply(percent);
  // The fewest missing sections that lift the résumé over the 70% rule.
  const toFill: { key: CompletenessPart; weight: number }[] = [];
  let reached = percent;
  for (const key of resume?.missing ?? []) {
    if (reached >= APPLY_THRESHOLD) break;
    toFill.push({ key, weight: WEIGHTS[key] });
    reached += WEIGHTS[key];
  }

  const inPreferredProvince = (job: DemoJob) =>
    !!resume?.province && job.province === resume.province;
  const jobs = [...DEMO_JOBS]
    .sort((a, b) => +inPreferredProvince(b) - +inPreferredProvince(a))
    .slice(0, 5);

  const stepLabel = (current: number) => (
    <span className="text-xs font-bold text-[#6B7280]">
      {t("stepCurrentOfTotal", { current, total: 3 })}
    </span>
  );

  return (
    <div className="pb-16">
      {/* The product loop. Step 1 is the eye-catcher: it says exactly what
          unlocks applying instead of only blocking it (report §2, F18). */}
      <section className={`${container} pt-8`}>
        <ol className="m-0 grid list-none gap-4 p-0 lg:grid-cols-[1.5fr_1fr_1fr]">
          <li
            className={`flex flex-col gap-4 p-6 shadow-[0_20px_48px_-24px_rgba(31,41,55,0.45)] md:p-7 ${card} ${
              ready ? "" : "ring-2 ring-[#D97706]"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                {stepLabel(1)}
                <h2 className="m-0 text-xl font-semibold tracking-tight">
                  {t("completeYourResume")}
                </h2>
              </div>
              <span className="text-4xl font-semibold tracking-tight tabular-nums">
                {percent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t("resumeCompleteness")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="relative h-2.5 rounded-full bg-[#F1F2F4]"
            >
              <div
                className={`absolute inset-y-0 left-0 rounded-full ${ready ? "bg-[#15803D]" : "bg-[#D97706]"}`}
                style={{ width: `${percent}%` }}
              />
              <div
                aria-hidden
                className="absolute -top-1 -bottom-1 w-0.5 rounded bg-navy"
                style={{ left: `${APPLY_THRESHOLD}%` }}
              />
            </div>
            {!ready && (
              <>
                <p className="m-0 text-sm font-semibold text-[#92400E]">
                  {toFill.length === 1
                    ? t("fillIn1MoreSectionToStartApplying")
                    : t("fillInNMoreSectionsToStartApplying", {
                        n: toFill.length,
                      })}
                </p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {toFill.map(({ key, weight }) => (
                    <li key={key}>
                      <Link
                        // Job intention is edited on My Profile; CV parts open their own section.
                        to={
                          key === "jobIntention"
                            ? `${base}/profile`
                            : `${base}/cv-editor/${key}`
                        }
                        className="flex items-center gap-2 rounded-md border border-solid border-[#F3D9B1] bg-[#FFF7E6] px-3.5 py-1.5 text-sm font-semibold text-ink no-underline hover:border-[#D97706]"
                      >
                        {t(key)}
                        <span className="font-bold text-[#15803D]">
                          +{weight}%
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </li>

          <li
            className={`flex flex-col gap-4 border border-solid border-[#E5E7EB] p-6 ${card}`}
          >
            <div className="flex flex-col gap-1">
              {stepLabel(2)}
              <h2 className="m-0 text-xl font-semibold tracking-tight">
                {t("applyToJobs")}
              </h2>
            </div>
            {ready ? (
              <Link to={`${base}/jobs`} className={darkButton}>
                {t("applyNow")}
              </Link>
            ) : (
              <span className="flex items-center gap-2 rounded-xl bg-page px-3.5 py-3 text-sm font-semibold text-[#4B5563]">
                <Lock className="h-4 w-4 flex-none" />
                {t("unlocksAtPercent", { percent: APPLY_THRESHOLD })}
              </span>
            )}
            <Link
              to={`${base}/applications`}
              className="mt-auto flex flex-col gap-0.5 text-sm no-underline"
            >
              <span className="font-bold text-ink">{t("myApplications")}</span>
              <span className="text-[#6B7280]">{t("noApplicationsYet")}</span>
            </Link>
          </li>

          <li
            className={`flex flex-col gap-4 border border-solid border-[#E5E7EB] p-6 ${card}`}
          >
            <div className="flex flex-col gap-1">
              {stepLabel(3)}
              <h2 className="m-0 text-xl font-semibold tracking-tight">
                {t("trackYourProgress")}
              </h2>
            </div>
            <ul className="m-0 mt-auto flex list-none flex-col gap-3 p-0 text-sm">
              {(
                [
                  ["messages", "noMessagesYet", "/messages"],
                  [
                    "growthRecord",
                    "trackEveryStepOfYourCareer",
                    "/profile#growthRecord",
                  ],
                ] as const
              ).map(([title, text, path]) => (
                <li key={title}>
                  <Link
                    to={base + path}
                    className="flex flex-col gap-0.5 no-underline"
                  >
                    <span className="font-bold text-ink">{t(title)}</span>
                    <span className="text-[#6B7280]">{t(text)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        </ol>
      </section>

      <section
        id={HOME_JOBS_ID}
        className={`${container} scroll-mt-28 pt-16 lg:scroll-mt-20`}
      >
        <SectionHeading title={t("recommendedJobs")} to={`${base}/jobs`} />
        {recommendations?.cvReady ? (
          recommendations.items.length ? (
            <MatchList items={recommendations.items} className={card} />
          ) : (
            <p className={`m-0 p-6 text-[#475569] ${card}`}>
              {t("noJobsMatchYourCvYet")}{" "}
              <Link to={`${base}/jobs`} className="font-semibold text-brand">
                {t("viewAll")}
              </Link>
            </p>
          )
        ) : (
          <>
            {recommendations && (
              <Link
                to={`${base}/cv-editor`}
                className="mb-4 inline-block font-semibold text-brand"
              >
                {t("completeYourCvToSeeJobsThatMatchYou")}
              </Link>
            )}
            <JobList jobs={jobs} />
          </>
        )}
      </section>

      <section className={`${container} pt-16`}>
        <SectionHeading title={t("suggestedCourses")} to={`${base}/classes`} />
        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
          {courses?.map((c, i) => (
            <li
              key={c.id}
              data-reveal
              style={{ "--d": `${i * 90}ms` } as CSSProperties}
            >
              <Link
                to={`${base}/classes/${c.id}`}
                className={`lift group flex h-full flex-col items-start gap-3 p-6 no-underline ${card}`}
              >
                <span
                  className={`rounded px-2 py-0.5 text-xs font-semibold ${CATEGORY[c.category].tag}`}
                >
                  {t(CATEGORY[c.category].label)}
                </span>
                <span className="text-lg leading-snug font-semibold tracking-tight text-ink group-hover:text-brand">
                  {c.title}
                </span>
                <span className="mt-auto flex flex-wrap items-center gap-2 pt-2 text-sm">
                  <span className="rounded-md bg-[#ECFDF3] px-3 py-1 font-bold text-[#15803D]">
                    {t("chapters1And2AreFree")}
                  </span>
                  <span className="text-[#6B7280]">
                    {t("countChapters", { count: c.chapterCount })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
