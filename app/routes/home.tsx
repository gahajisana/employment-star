import { env } from "cloudflare:workers";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useState, type CSSProperties } from "react";
import { Link, useLoaderData } from "react-router";

import { inboxLink } from "../applications/inbox-links";
import {
  listApplications,
  type ApplicationListItem,
} from "../applications/applications.server";
import {
  APPLICATION_STATUS_LABEL,
  type ApplicationStatus,
} from "../applications/types";
import { CATEGORY } from "../classes/category";
import { listClasses, type ClassSummary } from "../classes/classes.server";
import { ProgressBar } from "../classes/ui";
import { HomePage } from "../home/home-page";
import {
  DEFAULT_LANG,
  isLang,
  localizedCatalogText,
  type MessageKey,
  translate,
  useLang,
  useT,
} from "../i18n";
import { createDb } from "../db/index.server";
import { loadHomeCatalog } from "../home/catalog.server";
import { getCurrentUser } from "../lib/auth/session.server";
import { JobCard } from "../jobs/job-card";
import { HOME_JOBS_ID, jobDetailLink } from "../jobs/links";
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
      application: null,
      course: null,
      catalog,
    };
  const [{ content, jobIntention }, recommendations, classes, applications] =
    await Promise.all([
      getResume(db, user.id),
      getRecommendations(db, user.id),
      listClasses(db, user.id, lang),
      listApplications(db, user.id, { limit: 1 }),
    ]);
  const { percent, missing } = completeness(content, jobIntention);
  return {
    name: content.basicInformation?.fullName.split(" ")[0] || null,
    resume: { percent, missing },
    recommendations,
    application: applications.items[0] ?? null,
    // A class in progress first, else the first one not started.
    course:
      classes.find((c) => c.done && c.done < c.chapterCount) ??
      classes.find((c) => !c.done) ??
      null,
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
    <section className={`${container} py-20`}>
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
 * Signed-in Home: latest application, jobs picked from the CV, then one
 * class and the CV nudge. Calm on purpose: no stats, no side column.
 */
function MemberDashboard() {
  const t = useT();
  const lang = useLang();
  const base = `/${lang}`;
  const { resume, recommendations, application, course, catalog } =
    useLoaderData<typeof loader>();

  const picks = recommendations?.cvReady
    ? recommendations.items.slice(0, 3)
    : null;

  return (
    <div className="page-wrap flex flex-col gap-10 px-gutter pt-2 pb-16">
      {application && <LatestApplication application={application} />}

      <section
        id={HOME_JOBS_ID}
        aria-labelledby="home-picks-title"
        className="scroll-mt-28 lg:scroll-mt-20"
      >
        <div className="mb-4 flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2
              id="home-picks-title"
              className="m-0 text-xl font-semibold tracking-[-0.01em]"
            >
              {t("recommendedJobs")}
            </h2>
            <p className="m-0 text-sm text-[#64748B]">
              {t("jobsPickedFromYourResumeAndJobIntention")}
            </p>
          </div>
          <Link
            to={`${base}/jobs`}
            className="flex flex-none items-center gap-1.5 text-sm font-semibold text-brand no-underline hover:underline"
          >
            {t("viewAll")}
            <ArrowRightOutlined aria-hidden className="text-xs" />
          </Link>
        </div>
        {picks?.length === 0 ? (
          <p className={`m-0 p-6 text-[#475569] ${card}`}>
            {t("noJobsMatchYourCvYet")}
          </p>
        ) : (
          <>
            {!picks && recommendations && (
              <Link
                to={`${base}/cv-editor`}
                className="mb-4 inline-block font-semibold text-brand"
              >
                {t("completeYourCvToSeeJobsThatMatchYou")}
              </Link>
            )}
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
          </>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {course && <ClassNudge course={course} />}
        {resume && <ResumeNudge {...resume} />}
      </div>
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
    <span className="flex flex-col gap-2">
      <span className="flex items-center gap-3 text-xs text-[#475569]">
        <span
          aria-hidden
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-soft"
        >
          <span
            className="block h-full rounded-full bg-brand"
            style={{ width: `${score}%` }}
          />
        </span>
        <span className="font-semibold text-brand">
          {t("scoreMatch", { score })}
        </span>
      </span>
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
  );
}

const STEPS = ["delivered", "pending", "interview_invited"] as const;

/** The newest application and where it stands: sent, pending, interview. */
function LatestApplication({
  application,
}: {
  application: ApplicationListItem;
}) {
  const t = useT();
  const lang = useLang();
  const { status, job } = application;
  const title = localizedCatalogText(lang, job.title, job.titleEn);
  const reached = STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <section
      aria-labelledby="home-application-title"
      className={`flex flex-col gap-4 px-5 py-5 md:px-6 ${card}`}
    >
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2
            id="home-application-title"
            className="m-0 text-xs font-semibold tracking-[0.08em] text-[#64748B] uppercase"
          >
            {t("latestApplication")}
          </h2>
          <span lang={title.language} className="text-[15px] font-semibold">
            {title.text ?? job.title} · {job.company}
          </span>
          <span
            className={`text-sm font-semibold ${status === "not_suitable" ? "text-[#B91C1C]" : "text-[#0F766E]"}`}
          >
            {t(APPLICATION_STATUS_LABEL[status])}
          </span>
        </div>
        <Link
          to={inboxLink(lang, { application: application.id })}
          className="press flex-none rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-white no-underline hover:bg-brand-dark"
        >
          {t("viewApplication")}
        </Link>
      </div>
      {reached >= 0 && (
        <ol className="m-0 grid list-none grid-cols-3 gap-2 border-0 border-t border-solid border-[#F1F3F5] p-0 pt-4 text-[13px]">
          {STEPS.map((step, i) => (
            <li
              key={step}
              aria-current={i === reached ? "step" : undefined}
              className={`flex items-center gap-2 ${i <= reached ? "text-ink" : "text-[#94A3B8]"} ${i === reached ? "font-semibold" : ""}`}
            >
              <StepDot
                state={i < reached ? "done" : i === reached ? "now" : "todo"}
              />
              <span className="truncate">
                {t(APPLICATION_STATUS_LABEL[step as ApplicationStatus])}
              </span>
              {i < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className={`hidden h-0.5 flex-1 sm:block ${i < reached ? "bg-brand" : "bg-[#E2E8F0]"}`}
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function StepDot({ state }: { state: "done" | "now" | "todo" }) {
  if (state === "done")
    return (
      <span
        aria-hidden
        className="grid size-[18px] flex-none place-items-center rounded-full bg-brand"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-2.5"
          fill="none"
          stroke="#fff"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12l5 5L19 7" />
        </svg>
      </span>
    );
  return (
    <span
      aria-hidden
      className={`size-[18px] flex-none rounded-full border-solid bg-white ${state === "now" ? "border-[5px] border-brand" : "border-2 border-[#CBD5E1]"}`}
    />
  );
}

/** One class: the one in progress, else the next to start. */
function ClassNudge({ course }: { course: ClassSummary }) {
  const t = useT();
  const lang = useLang();
  const tone = CATEGORY[course.category];
  const started = !!course.done;
  return (
    <Link
      to={`/${lang}/classes/${course.id}`}
      className={`group flex items-center gap-4 p-[18px] text-ink no-underline hover:border-[#BFD3FE] ${card}`}
    >
      <span
        aria-hidden
        className={`grid size-[72px] flex-none place-items-center rounded-[14px] ${tone.tile}`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke={tone.icon}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-7"
        >
          <path d={tone.glyph} />
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-xs font-semibold" style={{ color: tone.icon }}>
          {t(started ? "continueLearning" : "careerClasses")}
        </span>
        <span className="text-[15px] font-semibold group-hover:text-brand">
          {course.title}
        </span>
        {started ? (
          <span className="mt-1 flex flex-col gap-1.5 text-xs text-[#64748B]">
            <ProgressBar
              done={course.done ?? 0}
              total={course.chapterCount}
              label={course.title}
            />
            {t("doneOfTotalChaptersDone", {
              done: course.done ?? 0,
              total: course.chapterCount,
            })}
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
 * CV completeness as a ring. Under the 70% rule it names the fewest
 * sections that unlock applying (report §2, F18); above it, the next one.
 */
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
  const toFill: CompletenessPart[] = [];
  let reached = percent;
  for (const key of missing) {
    if (ready ? toFill.length : reached >= APPLY_THRESHOLD) break;
    toFill.push(key);
    reached += WEIGHTS[key];
  }
  // Job intention is edited on My Profile; CV parts open their own section.
  const partLink = (key: CompletenessPart) =>
    key === "jobIntention" ? `${base}/profile` : `${base}/cv-editor/${key}`;
  const tone = ready ? "#15803D" : "#B45309";
  return (
    <section
      aria-labelledby="home-cv-title"
      className={`flex items-center gap-4 p-[18px] ${card}`}
    >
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
            stroke={tone}
            strokeWidth="7"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${percent} 100`}
          />
        </svg>
        <span className="text-[15px] font-bold tabular-nums">{percent}%</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h2
          id="home-cv-title"
          className="m-0 text-xs font-semibold"
          style={{ color: tone }}
        >
          {t("resumeCompleteness")}
        </h2>
        {!ready && (
          <span className="text-[15px] font-semibold">
            {toFill.length === 1
              ? t("fillIn1MoreSectionToStartApplying")
              : t("fillInNMoreSectionsToStartApplying", { n: toFill.length })}
          </span>
        )}
        {toFill.length ? (
          <span className="flex flex-wrap gap-2">
            {toFill.map((key) => (
              <Link
                key={key}
                to={partLink(key)}
                className="flex items-center gap-1.5 rounded-[10px] border border-solid border-[#E2E8F0] px-3 py-1 text-sm font-semibold text-ink no-underline hover:border-brand"
              >
                {t(key)}
                <span className="text-[#15803D]">+{WEIGHTS[key]}%</span>
              </Link>
            ))}
          </span>
        ) : (
          <Link
            to={`${base}/cv-editor`}
            className="text-sm font-semibold text-brand"
          >
            {t("yourResumeIsPercentComplete", { percent })}
          </Link>
        )}
      </span>
    </section>
  );
}
