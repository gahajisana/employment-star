import { env } from "cloudflare:workers";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BookOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  HeartFilled,
  HeartOutlined,
  InfoCircleFilled,
  SafetyCertificateFilled,
  ShareAltOutlined,
  SolutionOutlined,
  TeamOutlined,
  TranslationOutlined,
} from "@ant-design/icons";
import type { ReactNode } from "react";
import {
  data,
  Link,
  redirect,
  useActionData,
  useFetcher,
  useLoaderData,
  useLocation,
} from "react-router";

import { getApplication } from "../applications/applications.server";
import { createDb, type AppDb } from "../db/index.server";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  type Lang,
  translate,
  useLang,
  useT,
} from "../i18n";
import {
  getJobDetailWithSkills,
  isJobSaved,
  removeSavedJob,
  saveJob,
} from "../jobs/catalog.server";
import { CompanyLogo } from "../jobs/company-logo";
import { getDemoJobDetail } from "../jobs/demo.server";
import {
  formatEducation,
  formatExperience,
  formatLanguages,
  formatSalary,
} from "../jobs/format";
import { JobCard } from "../jobs/job-card";
import { JobText } from "../jobs/job-text";
import type {
  JobDetail as JobDetailData,
  JobSummary,
} from "../jobs/jobs.contracts";
import { jobDetailLink } from "../jobs/links";
import { JobsLoadError } from "../jobs/load-error";
import { PostedDate } from "../jobs/posted-date";
import { getCurrentUser } from "../lib/auth/session.server";
import { matchJob, toMatchProfile } from "../matching/match";
import { MatchBox } from "../matching/match-box";
import { getResume } from "../resume/resume.server";
import type { Route } from "./+types/job-detail";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export async function loader({ request, params }: Route.LoaderArgs) {
  const demo = getDemoJobDetail(params.jobId);
  if (demo) return { ...demo, saved: null, applied: null, match: null };

  const db = createDb(env.DB);
  const result = await getJobDetailWithSkills(db, params.jobId);
  if (!result) {
    return data(
      { detail: null, demo: null, saved: null, applied: null, match: null },
      { status: 404 },
    );
  }

  const { detail, skills } = result;
  const user = await getCurrentUser(request, env);
  const [saved, application, match] = user
    ? await Promise.all([
        isJobSaved(db, user.id, detail.job.id),
        getApplication(db, user.id, detail.job.id),
        matchFor(db, user.id, detail, skills),
      ])
    : [null, null, null];
  return { detail, demo: null, saved, applied: Boolean(application), match };
}

async function matchFor(
  db: AppDb,
  userId: string,
  detail: JobDetailData,
  skills: string[],
) {
  const { content, jobIntention } = await getResume(db, userId);
  const profile = toMatchProfile(content, jobIntention);
  return profile
    ? matchJob(profile, {
        ...detail.job,
        experienceMinYears: detail.experience?.minYears ?? null,
        skills,
      })
    : null;
}

function jobLoginPath(lang: Lang, jobId: string, search: string) {
  const { pathname } = jobDetailLink(lang, jobId, search);
  const redirectTo = encodeURIComponent(`${pathname}${search}`);
  return `/${lang}/login?redirectTo=${redirectTo}`;
}

export async function action({ request, params, url }: Route.ActionArgs) {
  const fail = (
    status: number,
    message:
      "couldNotUpdateSavedJob" | "jobNotFound" = "couldNotUpdateSavedJob",
  ) => data({ ok: false as const, message }, { status });
  if (request.method !== "POST") return fail(405);
  const { lang, jobId } = params;
  if (
    !isLang(lang) ||
    !jobId ||
    jobId.length > 100 ||
    getDemoJobDetail(jobId)
  ) {
    return fail(404, "jobNotFound");
  }

  const form = await request.formData().catch(() => null);
  const intent = form?.get("intent");
  if (intent !== "save" && intent !== "unsave") return fail(400);

  try {
    const user = await getCurrentUser(request, env);
    if (!user) {
      return redirect(jobLoginPath(lang, jobId, url.search), 303);
    }

    const db = createDb(env.DB);
    if (intent === "save") {
      if (!(await saveJob(db, user.id, jobId))) return fail(404, "jobNotFound");
    } else {
      await removeSavedJob(db, user.id, jobId);
    }
    return { ok: true as const };
  } catch (error) {
    console.error("Could not update saved job", error);
    return fail(500);
  }
}

export function meta({ params, loaderData }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const title = loaderData?.detail?.job.title ?? translate(lang, "jobNotFound");
  return [{ title: `${title} | Employment Star` }];
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadThisJob" />;
}

const container = "page-wrap px-gutter pt-7 sm:pt-9";
const panel = "rounded-2xl border border-solid border-[#E5E7EB] bg-white";
const unavailableButton =
  "inline-flex h-11 cursor-not-allowed items-center justify-center gap-2 rounded-[10px] border border-solid border-[#E5E7EB] bg-[#F8F9FA] text-sm font-medium text-[#6B7280]";
const saveButton =
  "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] border border-solid text-brand no-underline hover:border-brand hover:bg-brand-soft hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:opacity-60";

function CompanyName({
  company,
  verified,
}: {
  company: JobSummary["company"];
  verified?: boolean;
}) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-1.5">
      {company.name}
      {verified && (
        <SafetyCertificateFilled
          aria-label={t("verified")}
          className="shrink-0 text-sm text-[#1D5DD8]"
        />
      )}
    </span>
  );
}

function JobActions({
  job,
  demo,
  saved,
  applied,
}: {
  job: JobSummary;
  demo: boolean;
  saved: boolean | null;
  applied: boolean | null;
}) {
  const t = useT();
  const lang = useLang();
  const { search } = useLocation();
  const fetcher = useFetcher<typeof action>();
  const actionData = useActionData<typeof action>();
  const result = fetcher.data ?? actionData;
  const pending = fetcher.state !== "idle";
  const Heart = saved ? HeartFilled : HeartOutlined;

  return (
    <>
      <div className="flex gap-2">
        {job.status === "closed" || demo || applied ? (
          <button
            type="button"
            disabled
            className="h-11 flex-1 cursor-not-allowed rounded-[10px] border-0 bg-brand-soft px-6 text-sm font-medium text-brand"
          >
            {t(
              job.status === "closed"
                ? "jobClosed"
                : applied
                  ? "applied"
                  : "applyNow",
            )}
          </button>
        ) : (
          <Link
            to={`/${lang}/jobs/${encodeURIComponent(job.id)}/apply`}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-[10px] bg-brand px-6 text-sm font-medium text-white no-underline hover:opacity-90"
          >
            {t("applyNow")}
          </Link>
        )}
        {demo ? (
          <button
            type="button"
            disabled
            aria-label={t("saveJob")}
            className={`${unavailableButton} w-11`}
          >
            <HeartOutlined aria-hidden className="text-base" />
          </button>
        ) : saved === null ? (
          <Link
            to={jobLoginPath(lang, job.id, search)}
            aria-label={t("logInToSaveJob")}
            title={t("logInToSaveJob")}
            className={`${saveButton} border-[#E5E7EB] bg-white`}
          >
            <HeartOutlined aria-hidden className="text-base" />
          </Link>
        ) : (
          <fetcher.Form method="post">
            <button
              type="submit"
              name="intent"
              value={saved ? "unsave" : "save"}
              aria-label={t("saveJob")}
              aria-pressed={saved}
              aria-busy={pending || undefined}
              title={t(saved ? "removeSavedJob" : "saveJob")}
              disabled={pending}
              className={`${saveButton} ${saved ? "border-[#BFD3FE] bg-brand-soft" : "border-[#E5E7EB] bg-white"}`}
            >
              <Heart aria-hidden className="text-base" />
            </button>
          </fetcher.Form>
        )}
        <button
          type="button"
          disabled
          aria-label={t("shareJob")}
          className={`${unavailableButton} w-11`}
        >
          <ShareAltOutlined aria-hidden className="text-base" />
        </button>
      </div>
      {!pending && result?.ok === false && (
        <p role="alert" className="m-0 text-xs text-[#B42318]">
          {t(result.message)}
        </p>
      )}
    </>
  );
}

export default function JobDetail() {
  const { detail, demo, saved, applied, match } =
    useLoaderData<typeof loader>();
  const lang = useLang();
  const t = useT();
  const { search } = useLocation();
  const backLink = (
    <Link
      to={{ pathname: `/${lang}/jobs`, search }}
      className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563] no-underline hover:text-ink"
    >
      <ArrowLeftOutlined aria-hidden />
      {t("backToJobs")}
    </Link>
  );

  if (!detail) {
    return (
      <main className={`${container} plain-headings`}>
        <section className={`${panel} p-6 sm:p-8`}>
          <h1 className="m-0 text-2xl font-semibold">{t("jobNotFound")}</h1>
          <p className="mt-2 mb-5 text-[#4B5563]">
            {t("theRequestedPageCouldNotBeFound")}
          </p>
          {backLink}
        </section>
      </main>
    );
  }

  const {
    job,
    companyDescription,
    responsibilities,
    requirements,
    experience,
    headcount,
    workAddress,
    similarJobs,
  } = detail;
  const location =
    job.workType === "remote" ? t("remote") : `${job.city}, ${job.province}`;
  const education = job.educationLevels
    .map((level) => formatEducation(level, lang))
    .join(" / ");
  const languages = formatLanguages(job.languageRequirements, lang);

  const fact = (icon: ReactNode, text: ReactNode) => (
    <li className="flex items-center gap-2 rounded-full border border-solid border-[#E2E8F0] bg-white px-3.5 py-1.5 text-[#334155]">
      <span aria-hidden className="text-brand">
        {icon}
      </span>
      {text}
    </li>
  );

  return (
    <main className="plain-headings">
      <article
        aria-labelledby="job-title"
        // Pairs with the clicked home card so it morphs into this page.
        style={{ viewTransitionName: "job-card" }}
      >
        <div className="hero-wash">
          <div className="page-wrap px-gutter pt-6 pb-9">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              {backLink}
              <p className="m-0 text-sm text-[#64748B]">
                <PostedDate postedAt={job.postedAt} />
              </p>
            </div>

            <header className="flex flex-wrap items-start gap-x-8 gap-y-6">
              <div className="flex min-w-0 flex-[1_1_560px] items-start gap-4 sm:gap-5">
                <CompanyLogo company={job.company} large />
                <div className="min-w-0 flex-1">
                  <h1
                    id="job-title"
                    lang={demo ? undefined : "id"}
                    title={job.title}
                    className="m-0 line-clamp-2 text-[clamp(1.5rem,2.6vw,2.125rem)] leading-tight font-semibold tracking-[-0.02em] wrap-break-word"
                  >
                    {job.title}
                  </h1>
                  <p className="m-0 mt-2 text-base text-[#475569]">
                    <CompanyName
                      company={job.company}
                      verified={demo?.companyVerified}
                    />
                    {job.company.industry && ` · ${job.company.industry}`}
                  </p>
                  <ul className="m-0 mt-5 flex list-none flex-wrap gap-2 p-0 text-sm">
                    {fact(<SolutionOutlined />, t(job.jobType))}
                    {fact(
                      <EnvironmentOutlined />,
                      <>
                        {job.workType !== "remote" && `${t(job.workType)} · `}
                        {location}
                      </>,
                    )}
                    {(!demo || responsibilities) &&
                      fact(
                        <ClockCircleOutlined />,
                        <>
                          {t("experience")}:{" "}
                          {formatExperience(experience, lang)}
                        </>,
                      )}
                    {fact(<BookOutlined />, education || t("notRequired"))}
                    {languages &&
                      fact(
                        <TranslationOutlined />,
                        <>
                          {t("requiredLanguages")}: {languages}
                        </>,
                      )}
                    {headcount !== null &&
                      fact(
                        <TeamOutlined />,
                        <>
                          {t("numberOfOpenings")}:{" "}
                          {new Intl.NumberFormat(LOCALES[lang]).format(
                            headcount,
                          )}
                        </>,
                      )}
                  </ul>
                </div>
              </div>

              <div className="flex w-full flex-col gap-4 rounded-2xl border border-solid border-[#E5E7EB] bg-white p-5 text-ink shadow-[0_12px_32px_-22px_rgba(15,27,61,0.35)] sm:w-auto sm:min-w-[340px]">
                <div>
                  <p className="m-0 text-xs text-[#64748B]">{t("salary")}</p>
                  <p className="m-0 mt-1 text-xl font-semibold tabular-nums">
                    {formatSalary(job, lang)}
                  </p>
                </div>
                <JobActions
                  key={job.id}
                  job={job}
                  demo={demo !== null}
                  saved={saved}
                  applied={applied}
                />
                <p className="m-0 max-w-[40ch] text-xs leading-relaxed text-[#64748B]">
                  {demo
                    ? t(
                        "theseAreSampleListingsApplicationsAndLiveCompanyDataWillBeConnectedLater",
                      )
                    : job.status === null
                      ? t("vacancyStatusNotConfirmed")
                      : null}
                </p>
              </div>
            </header>
          </div>
        </div>

        <div className="page-wrap grid items-start gap-6 px-gutter pt-8 pb-16 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className={`${panel} min-w-0 overflow-hidden`}>
            <p className="m-0 flex items-center gap-2.5 border-0 border-b border-solid border-[#D4E7FA] bg-[#ECF5FF] px-5 py-3 text-sm font-medium text-[#263A53] sm:px-8">
              <InfoCircleFilled
                aria-hidden
                className="text-base text-[#1D5DD8]"
              />
              {t("companiesShouldNeverChargeYouAFeeToApplyForAJob")}
            </p>

            <div className="space-y-8 p-5 sm:p-8">
              <section aria-labelledby="job-description">
                <h2
                  id="job-description"
                  className="m-0 text-xl font-semibold tracking-tight"
                >
                  {t("jobDescription")}
                </h2>
                {responsibilities || requirements ? (
                  <div className="mt-5 space-y-7 text-[15px] leading-relaxed text-[#334155]">
                    <div>
                      <h3 className="m-0 mb-2 text-base font-semibold text-ink">
                        {t("responsibilities")}
                      </h3>
                      <JobText key={job.id} text={responsibilities} />
                    </div>
                    <div>
                      <h3 className="m-0 mb-2 text-base font-semibold text-ink">
                        {t("requirements")}
                      </h3>
                      <JobText key={job.id} text={requirements} />
                      {demo && demo.skills.length > 0 && (
                        <ul
                          aria-label={t("skillsRequired")}
                          className="mt-4 mb-0 flex list-none flex-wrap gap-2 p-0"
                        >
                          {demo.skills.map((skill) => (
                            <li
                              key={skill}
                              className="rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand-dark"
                            >
                              {skill}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 mb-0 text-sm text-[#4B5563]">
                    {t("thisSampleListingDoesNotHaveAJobDescriptionYet")}
                  </p>
                )}
              </section>

              <section
                aria-labelledby="job-location"
                className="flex items-start gap-3 rounded-xl bg-page px-4 py-4"
              >
                <EnvironmentOutlined aria-hidden className="mt-1 text-brand" />
                <div>
                  <h2
                    id="job-location"
                    className="m-0 text-xs font-semibold tracking-wide text-[#64748B] uppercase"
                  >
                    {t("workLocation")}
                  </h2>
                  <p className="m-0 mt-1 text-sm font-medium">{location}</p>
                  {workAddress && (
                    <p className="m-0 mt-1 text-sm text-[#475569]">
                      {workAddress}
                    </p>
                  )}
                </div>
              </section>
            </div>
          </div>

          <aside className="grid min-w-0 gap-6 lg:sticky lg:top-[88px]">
            {match && <MatchBox match={match} className={panel} />}
            <section
              aria-label={t("aboutTheCompany")}
              className={`${panel} p-6`}
            >
              <div className="flex items-center gap-3.5">
                <CompanyLogo company={job.company} />
                <div className="min-w-0">
                  <h2 className="m-0 text-base font-semibold">
                    <CompanyName
                      company={job.company}
                      verified={demo?.companyVerified}
                    />
                  </h2>
                  {job.company.industry && (
                    <p className="m-0 mt-0.5 text-sm text-[#64748B]">
                      {job.company.industry}
                    </p>
                  )}
                </div>
              </div>
              {job.company.size && (
                <p className="m-0 mt-4 text-sm text-[#475569]">
                  {t("companySize")}: {job.company.size}
                </p>
              )}
              {companyDescription && (
                <p
                  lang="id"
                  className="m-0 mt-3 text-sm leading-relaxed whitespace-pre-wrap text-[#475569]"
                >
                  {companyDescription}
                </p>
              )}
              <button
                type="button"
                disabled
                className={`${unavailableButton} mt-5 w-full px-4`}
              >
                {t("viewCompany")} <ArrowRightOutlined aria-hidden />
              </button>
            </section>
          </aside>
        </div>
      </article>

      {similarJobs.length > 0 && (
        <section
          aria-labelledby="similar-jobs"
          className="page-wrap px-gutter pb-20"
        >
          <h2
            id="similar-jobs"
            className="m-0 mb-5 text-xl font-semibold tracking-tight"
          >
            {t("similarJobs")}
          </h2>
          <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-[repeat(auto-fill,minmax(340px,1fr))]">
            {similarJobs.map((otherJob) => (
              <li key={otherJob.id}>
                <JobCard
                  job={otherJob}
                  to={jobDetailLink(lang, otherJob.id, search)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
