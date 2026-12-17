import { env } from "cloudflare:workers";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useState, type CSSProperties } from "react";
import { Link, useLoaderData } from "react-router";

import { inboxLink } from "../applications/inbox-links";
import { StatusBadge } from "../applications/inbox-detail";
import {
  countApplications,
  listApplications,
  type ApplicationListItem,
} from "../applications/applications.server";
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_LABEL,
  type ApplicationStatus,
} from "../applications/types";
import { CATEGORY } from "../classes/category";
import {
  getContinueCourse,
  type ContinueCourse,
} from "../classes/classes.server";
import { ProgressBar } from "../classes/ui";
import { HomePage } from "../home/home-page";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  localizedCatalogText,
  type MessageKey,
  translate,
  useLang,
  useT,
} from "../i18n";
import { createDb } from "../db/index.server";
import { loadHomeCatalog } from "../home/catalog.server";
import { getCurrentUser } from "../lib/auth/session.server";
import { CompanyLogo } from "../jobs/company-logo";
import { JobCard } from "../jobs/job-card";
import { HOME_JOBS_ID, jobDetailLink } from "../jobs/links";
import { companyLogoUrl } from "../jobs/logos";
import { useSessionEmail } from "../lib/auth/use-session-email";
import { Star } from "../components/site-header";
import {
  APPLY_THRESHOLD,
  canApply,
  completeness,
  type CompletenessPart,
  WEIGHTS,
} from "../resume/completeness";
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

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const db = createDb(env.DB);
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const [user, catalog] = await Promise.all([
    getCurrentUser(request, env),
    loadHomeCatalog(db, url),
  ]);
  if (!user)
    return {
      name: null,
      resume: null,
      recommendations: null,
      applications: [],
      applicationCounts: {},
      course: null,
      catalog,
    };
  const [
    { content, jobIntention },
    recommendations,
    course,
    applications,
    applicationCounts,
  ] = await Promise.all([
    getResume(db, user.id),
    getRecommendations(db, user.id),
    getContinueCourse(db, user.id, lang),
    listApplications(db, user.id, { limit: 3 }),
    countApplications(db, user.id),
  ]);
  const { percent, missing } = completeness(content, jobIntention);
  return {
    name: content.basicInformation?.fullName.split(" ")[0] || null,
    resume: { percent, missing },
    recommendations,
    applications: applications.items,
    applicationCounts,
    course,
    catalog,
  };
}

// Home filters only change the URL; HomePage fetches the matching catalog itself.
export { shouldRevalidate } from "./lang-layout";

const container = "page-wrap px-gutter";
const card = "rounded-2xl border border-solid border-[#E5E7EB] bg-white";

export default function Home() {
  const t = useT();
  const email = useSessionEmail();
  const { catalog, name, recommendations } = useLoaderData<typeof loader>();
  const picked = recommendations?.items.length ?? 0;
  return email ? (
    <HomePage
      catalog={catalog}
      eyebrow={
        picked > 0 &&
        (picked === 1
          ? t("1JobPickedForYou")
          : t("countJobsPickedForYou", { count: picked }))
      }
      title={name ? t("hiName", { name }) : `${t("welcomeBack")},`}
      titleAccent={t("readyForYourNextStep")}
      dashboard={<MemberDashboard />}
    />
  ) : (
    <HomePage
      catalog={catalog}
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
    <section className={`${container} pt-4 pb-20`}>
      <div data-reveal className="mb-14 flex flex-col gap-3">
        <span className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
          {t("howItWorks")}
        </span>
        <h2 className="m-0 font-[family-name:var(--font-display)] text-[clamp(28px,3vw,44px)] leading-[1.08] font-bold tracking-[-0.03em]">
          {t("fourStepsToYourInterview")}
        </h2>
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
            <li
              key={title}
              data-reveal
              style={{ "--d": `${i * 90}ms` } as CSSProperties}
            >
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
      <div
        data-reveal
        className="mx-auto flex max-w-[860px] flex-col items-center gap-6 rounded-2xl bg-navy px-8 py-10 text-center text-white md:flex-row md:px-10 md:text-left"
      >
        <img src="/logo.png" alt="" className="h-12 w-12 flex-none" />
        <div className="flex flex-1 flex-col gap-2">
          <h2 className="m-0 font-[family-name:var(--font-display)] text-[clamp(22px,2.2vw,28px)] leading-[1.15] font-bold tracking-[-0.02em] text-balance">
            {t("readyToTakeTheNextStep")}
          </h2>
          <p className="m-0 max-w-[52ch] text-sm leading-relaxed text-[#C7D0E3]">
            {t(
              "signInWithYourEmailToSaveOpeningsCompleteYourCvAndTrackApplicationsYourAccountIsCreatedAutomatically",
            )}
          </p>
        </div>
        <Link
          to={`/${lang}/login`}
          className="press inline-flex flex-none items-center gap-2 rounded-[10px] bg-white px-6 py-3 text-[15px] font-bold text-navy no-underline hover:bg-brand-soft"
        >
          {t("logIn")}
          <ArrowRightOutlined aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/**
 * Signed-in Home. New members start with three steps; once they apply, their
 * applications take that place, with the CV and one class beside them.
 */
function MemberDashboard() {
  const t = useT();
  const lang = useLang();
  const base = `/${lang}`;
  const {
    resume,
    recommendations,
    applications,
    applicationCounts,
    course,
    catalog,
  } = useLoaderData<typeof loader>();

  const picks = recommendations?.cvReady ? recommendations.items : null;

  return (
    <div className="page-wrap flex flex-col gap-10 px-gutter pt-2 pb-16">
      {applications.length ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <MyApplications items={applications} counts={applicationCounts} />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
            {resume && <ResumeNudge {...resume} />}
            {course && <ClassNudge course={course} />}
          </div>
        </div>
      ) : (
        resume && <StartSteps resume={resume} course={course} />
      )}

      <section
        id={HOME_JOBS_ID}
        aria-labelledby="home-picks-title"
        className="scroll-mt-28 lg:scroll-mt-20"
      >
        <div className="mb-4 flex flex-col items-start gap-1">
          <h2
            id="home-picks-title"
            className="m-0 text-xl font-semibold tracking-[-0.01em]"
          >
            {t(picks ? "recommendedJobs" : "latestJobs")}
          </h2>
          {picks ? (
            <p className="m-0 text-sm text-[#64748B]">
              {t("jobsPickedFromYourResumeAndJobIntention")}
            </p>
          ) : (
            <Link
              to={`${base}/cv-editor`}
              className="text-sm font-semibold text-brand"
            >
              {t("completeYourCvToSeeJobsThatMatchYou")}
            </Link>
          )}
        </div>
        {picks?.length === 0 ? (
          <p className={`m-0 p-6 text-[#475569] ${card}`}>
            {t("noJobsMatchYourCvYet")}
          </p>
        ) : (
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 lg:grid-cols-3">
            {picks
              ? picks.map(({ job, match }) => (
                  <li key={job.id}>
                    <JobCard
                      job={job}
                      to={jobDetailLink(lang, job.id, "")}
                      footer={
                        <MatchMeter
                          score={match.score}
                          reasons={match.reasons}
                        />
                      }
                    />
                  </li>
                ))
              : catalog.jobs.items.slice(0, 3).map((job) => (
                  <li key={job.id}>
                    <JobCard job={job} to={jobDetailLink(lang, job.id, "")} />
                  </li>
                ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Score bar and the top reasons under a recommended job. Static: no motion. */
function MatchMeter({
  score,
  reasons,
}: {
  score: number;
  reasons: readonly MessageKey[];
}) {
  const t = useT();
  return (
    <span className="-mx-6 -mb-5 flex flex-col gap-2 bg-linear-to-r from-[#EAF1FF] to-[#F6F9FF] px-6 py-3.5 sm:-mx-7 sm:px-7">
      <span className="flex items-center gap-3">
        <span className="text-sm font-bold text-brand">
          {t("scoreMatch", { score })}
        </span>
        <span
          aria-hidden
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-white"
        >
          <span
            className="block h-full rounded-full bg-brand"
            style={{ width: `${score}%` }}
          />
        </span>
      </span>
      <span className="flex flex-wrap gap-x-4 gap-y-1">
        {reasons.map((key) => (
          <span
            key={key}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]"
          >
            <Star className="h-3.5 w-3.5" />
            {t(key)}
          </span>
        ))}
      </span>
    </span>
  );
}

const STATUS_TONE: Record<ApplicationStatus, string> = {
  delivered: "from-[#E7F8F1] to-[#CDEFE0] text-[#065F46]",
  pending: "from-[#FFF6E0] to-[#FDE8B4] text-[#92400E]",
  interview_invited: "from-[#E3ECFF] to-[#C9DAFF] text-brand",
  not_suitable: "from-[#FFF1ED] to-[#FFD9D0] text-[#B91C1C]",
};

/** A count per status that opens that list, then the newest applications. */
function MyApplications({
  items,
  counts,
}: {
  items: ApplicationListItem[];
  counts: Partial<Record<ApplicationStatus, number>>;
}) {
  const t = useT();
  const lang = useLang();
  const date = new Intl.DateTimeFormat(LOCALES[lang], {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  });
  return (
    <section
      aria-labelledby="home-applications-title"
      className={`flex flex-col p-5 md:p-6 lg:col-span-2 ${card}`}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2
          id="home-applications-title"
          className="m-0 text-xl font-semibold tracking-[-0.01em]"
        >
          {t("myApplications")}
        </h2>
        <Link
          to={inboxLink(lang)}
          className="flex flex-none items-center gap-1.5 text-sm font-semibold text-brand no-underline hover:underline"
        >
          {t("viewAll")}
          <ArrowRightOutlined aria-hidden className="text-xs" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {APPLICATION_STATUSES.map((status) => (
          <Link
            key={status}
            to={inboxLink(lang, { status })}
            className={`flex flex-col-reverse justify-end gap-0.5 rounded-xl bg-linear-to-br px-4 py-3 no-underline ${STATUS_TONE[status]}`}
          >
            <span className="text-[13px] leading-snug font-medium">
              {t(APPLICATION_STATUS_LABEL[status])}
            </span>{" "}
            <span className="text-[26px] leading-tight font-bold tabular-nums">
              {counts[status] ?? 0}
            </span>
          </Link>
        ))}
      </div>
      <ul className="m-0 mt-3 flex list-none flex-col p-0">
        {items.map(({ id, status, createdAt, job }) => {
          const title = localizedCatalogText(lang, job.title, job.titleEn);
          return (
            <li
              key={id}
              className="border-0 border-t border-solid border-[#F1F3F5] first:border-t-0"
            >
              <Link
                to={inboxLink(lang, { application: id })}
                className="group flex items-center gap-3.5 py-3 text-ink no-underline"
              >
                <CompanyLogo
                  company={{
                    name: job.company,
                    logoUrl: companyLogoUrl(job.logoKey),
                  }}
                />
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="flex min-w-0 flex-1 basis-full flex-col gap-0.5 sm:basis-0">
                    <span
                      lang={title.language}
                      className="text-[15px] font-semibold group-hover:text-brand"
                    >
                      {title.text ?? job.title}
                    </span>
                    <span className="text-[13px] text-[#64748B]">
                      {job.company} · {t("appliedOn")}{" "}
                      {date.format(new Date(createdAt))}
                    </span>
                  </span>
                  <StatusBadge status={status} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {items.length < 3 && (
        <Link
          to={`/${lang}/jobs`}
          className="mt-1 flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-[#BFD3FE] bg-[#F8FAFF] text-sm font-semibold text-brand no-underline hover:bg-brand-soft"
        >
          {t("browseJobs")}
          <ArrowRightOutlined aria-hidden className="text-xs" />
        </Link>
      )}
    </section>
  );
}

/** First visit: the CV, the first application and a class, as three cards. */
function StartSteps({
  resume: { percent, missing },
  course,
}: {
  resume: { percent: number; missing: CompletenessPart[] };
  course: ContinueCourse | null;
}) {
  const t = useT();
  const base = `/${useLang()}`;
  const ready = canApply(percent);
  const left = sectionsToFill(percent, missing);
  const next = left[0];
  const tone = course && CATEGORY[course.category];
  const tile = `group flex flex-col overflow-hidden text-ink no-underline ${card}`;
  const art = "grid h-32 flex-none place-items-center overflow-hidden";
  const body = "flex flex-1 flex-col items-start gap-1 p-5";
  const title = "m-0 text-[17px] font-semibold tracking-[-0.01em]";
  const text = "m-0 mb-4 text-sm text-[#64748B]";
  const button = (primary: boolean) =>
    `press mt-auto inline-flex items-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold no-underline ${
      primary
        ? "bg-brand text-white hover:bg-brand-dark"
        : "bg-brand-soft text-brand"
    }`;
  return (
    <section aria-labelledby="home-start-title">
      <h2
        id="home-start-title"
        className="m-0 mb-4 text-xl font-semibold tracking-[-0.01em]"
      >
        {t("getStarted")}
      </h2>
      <div className="grid gap-4 md:auto-cols-fr md:grid-flow-col">
        <div className={tile}>
          <span
            className={`${art} bg-linear-to-br from-[#E3ECFF] to-[#C9DAFF]`}
          >
            <span className="grid place-items-center rounded-full bg-white p-2">
              <CompletenessRing percent={percent} />
            </span>
          </span>
          <div className={body}>
            <h3 className={title}>{t("completeYourResume")}</h3>
            <p className={text}>
              {ready
                ? t("yourResumeIsPercentComplete", { percent })
                : left.length === 1
                  ? t("fillIn1MoreSectionToStartApplying")
                  : t("fillInNMoreSectionsToStartApplying", { n: left.length })}
            </p>
            <Link
              to={next ? partLink(base, next) : `${base}/cv-editor`}
              className={button(!ready)}
            >
              {next ? t(next) : t("cvEditor")}
              {next && <span className="opacity-80">+{WEIGHTS[next]}%</span>}
              <ArrowRightOutlined aria-hidden className="text-xs" />
            </Link>
          </div>
        </div>

        <Link to={`${base}/jobs`} className={tile}>
          <span
            aria-hidden
            className={`${art} place-items-end justify-center bg-linear-to-br from-[#FFF1ED] to-[#FFD9D0]`}
          >
            <JobSketch />
          </span>
          <span className={body}>
            <h3 className={title}>{t("applyToJobs")}</h3>
            <span className={text}>
              {ready
                ? t("recommendedFromYourResume")
                : t("unlocksAtPercent", { percent: APPLY_THRESHOLD })}
            </span>
            <span className={button(ready)}>
              {t("browseJobs")}
              <ArrowRightOutlined aria-hidden className="text-xs" />
            </span>
          </span>
        </Link>

        {course && tone && (
          <Link
            to={`${base}/classes/${course.id}/${course.chapter}`}
            className={tile}
          >
            <span aria-hidden className={`${art} ${tone.tile}`}>
              <span className="grid size-16 place-items-center rounded-2xl bg-white/80">
                <ClassGlyph course={course} />
              </span>
            </span>
            <span className={body}>
              <h3 className={title}>{course.title}</h3>
              {course.done > 0 ? (
                <span className={text}>
                  {t("chapterNOfTotal", {
                    n: course.chapter,
                    total: course.chapterCount,
                  })}{" "}
                  · {course.chapterTitle}
                </span>
              ) : (
                <span className={text}>
                  {t("careerClasses")} ·{" "}
                  {t("countChapters", { count: course.chapterCount })}
                </span>
              )}
              {course.done > 0 && (
                <ProgressBar
                  done={course.done}
                  total={course.chapterCount}
                  label={course.title}
                />
              )}
              <span className={button(false)}>
                {t(course.done ? "continueLearning" : "startLearning")}
                <ArrowRightOutlined aria-hidden className="text-xs" />
              </span>
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}

/** A job card drawn small; decoration only. */
function JobSketch() {
  return (
    <span className="flex h-26 w-52 flex-col gap-3 rounded-t-xl bg-white p-4 pb-0 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)]">
      <span className="flex items-center gap-2.5">
        <Star className="size-7 flex-none text-[#EF3B2D]" />
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="h-2 w-24 rounded-full bg-navy" />
          <span className="h-1.5 w-16 rounded-full bg-[#E2E8F0]" />
        </span>
      </span>
      <span className="h-1.5 flex-none rounded-full bg-[#E2E8F0]" />
      <span className="h-5 w-16 flex-none rounded-md bg-brand" />
    </span>
  );
}

function ClassGlyph({ course }: { course: ContinueCourse }) {
  const { icon, glyph } = CATEGORY[course.category];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke={icon}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-7"
    >
      <path d={glyph} />
    </svg>
  );
}

/** Latest in-progress class, or the first class not started yet. */
function ClassNudge({ course }: { course: ContinueCourse }) {
  const t = useT();
  const lang = useLang();
  const started = course.done > 0;
  return (
    <Link
      to={`/${lang}/classes/${course.id}/${course.chapter}`}
      className="group flex items-center gap-4 rounded-2xl border border-solid border-[#CFDAEF] bg-linear-to-r from-[#EEF3FF] to-[#DCE7FF] p-4 text-ink no-underline"
    >
      <span
        aria-hidden
        className={`grid size-[72px] flex-none place-items-center rounded-[14px] bg-white/80`}
      >
        <ClassGlyph course={course} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-xs font-semibold text-[#1E3A8A]">
          {t("careerClasses")}
        </span>
        <span className="text-[15px] font-semibold group-hover:text-brand">
          {course.title}
        </span>
        {started ? (
          <span className="mt-1 flex flex-col gap-1.5 text-xs text-[#64748B]">
            <span className="truncate">
              {t("chapterNOfTotal", {
                n: course.chapter,
                total: course.chapterCount,
              })}{" "}
              · {course.chapterTitle}
            </span>
            <ProgressBar
              done={course.done}
              total={course.chapterCount}
              label={course.title}
            />
          </span>
        ) : (
          <span className="text-[13px] text-[#64748B]">
            {t("countChapters", { count: course.chapterCount })}
          </span>
        )}
      </span>
    </Link>
  );
}

/**
 * Under the 70% rule, the fewest sections that unlock applying (report §2,
 * F18); above it, the next one.
 */
function sectionsToFill(percent: number, missing: CompletenessPart[]) {
  const ready = canApply(percent);
  const toFill: CompletenessPart[] = [];
  let reached = percent;
  for (const key of missing) {
    if (ready ? toFill.length : reached >= APPLY_THRESHOLD) break;
    toFill.push(key);
    reached += WEIGHTS[key];
  }
  return toFill;
}

/** Job intention is edited on My Profile; CV parts open their own section. */
const partLink = (base: string, key: CompletenessPart) =>
  key === "jobIntention" ? `${base}/profile` : `${base}/cv-editor/${key}`;

const ringTone = (percent: number) =>
  canApply(percent) ? "#15803D" : "#B45309";

function CompletenessRing({ percent }: { percent: number }) {
  const t = useT();
  return (
    <span
      role="progressbar"
      aria-label={t("resumeCompleteness")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="relative grid size-[72px] flex-none place-items-center"
    >
      <svg
        viewBox="0 0 72 72"
        aria-hidden
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx="36"
          cy="36"
          r="30"
          fill="none"
          stroke="#F1F3F5"
          strokeWidth="7"
        />
        <circle
          cx="36"
          cy="36"
          r="30"
          fill="none"
          stroke={ringTone(percent)}
          strokeWidth="7"
          strokeLinecap={percent ? "round" : "butt"}
          pathLength={100}
          strokeDasharray={`${percent} 100`}
        />
      </svg>
      <span className="text-[15px] font-bold tabular-nums">{percent}%</span>
    </span>
  );
}

/** CV completeness as a ring, with the next section to fill. */
function ResumeNudge({
  percent,
  missing,
}: {
  percent: number;
  missing: CompletenessPart[];
}) {
  const t = useT();
  const base = `/${useLang()}`;
  const ready = canApply(percent);
  const toFill = sectionsToFill(percent, missing);
  const next = toFill[0];
  return (
    <section
      aria-labelledby="home-cv-title"
      className="flex items-center gap-4 rounded-2xl bg-navy bg-[radial-gradient(70%_80%_at_100%_0%,rgba(37,99,235,0.55),transparent_70%)] p-5 text-white"
    >
      <span className="flex-none rounded-full bg-white p-1.5 text-ink">
        <CompletenessRing percent={percent} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <h2
          id="home-cv-title"
          className="m-0 text-xs font-semibold text-white/75"
        >
          {t("resumeCompleteness")}
        </h2>
        <Link
          to={`${base}/cv-editor`}
          className="text-[15px] font-semibold text-white no-underline hover:underline"
        >
          {ready
            ? t("yourResumeIsPercentComplete", { percent })
            : toFill.length === 1
              ? t("fillIn1MoreSectionToStartApplying")
              : t("fillInNMoreSectionsToStartApplying", { n: toFill.length })}
        </Link>
        {next && (
          <Link
            to={partLink(base, next)}
            className="press mt-2 flex items-center gap-1.5 rounded-[10px] bg-white px-3 py-1.5 text-sm font-semibold text-navy no-underline hover:bg-brand-soft"
          >
            {t(next)}
            <span className="text-[#15803D]">+{WEIGHTS[next]}%</span>
          </Link>
        )}
      </span>
    </section>
  );
}
