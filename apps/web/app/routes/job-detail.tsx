import { env } from "cloudflare:workers";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BookOutlined,
  CheckOutlined,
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
import { useEffect, useState, type ReactNode } from "react";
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
import { createDb, type AppDb } from "@employment-star/db";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  localizedCatalogText,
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
  JOB_LANGUAGE_LABELS,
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
  skills: string[][],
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
  const job = loaderData?.detail?.job;
  const title =
    (job && localizedCatalogText(lang, job.title, job.titleEn).text) ??
    translate(lang, "jobNotFound");
  return [{ title: `${title} | Employment Star` }];
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadThisJob" />;
}

const container = "page-wrap px-gutter pt-7 sm:pt-9";
const panel = "rounded-2xl border border-solid border-[#E5E7EB] bg-white";
const chip =
  "flex min-h-8 items-center gap-2 rounded-full border border-solid border-[#E2E8F0] bg-white px-3 py-1 text-[#334155]";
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

/** Copies `url`; older browsers and non-secure contexts have no async clipboard. */
async function copyToClipboard(url: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return;
  }
  const field = document.createElement("textarea");
  field.value = url;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  try {
    if (!document.execCommand("copy")) throw new Error("Copy failed");
  } finally {
    field.remove();
  }
}

function ShareJobButton({ job }: { job: JobSummary }) {
  const t = useT();
  const lang = useLang();
  const { pathname } = useLocation();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    const title = localizedCatalogText(lang, job.title, job.titleEn);
    // Sharing the route (not the current URL) drops unrelated filter params.
    const url = `${window.location.origin}${pathname}`;
    setCopied(false);

    if (navigator.share) {
      try {
        await navigator.share({ title: title.text ?? job.title, url });
        return;
      } catch (error) {
        // Dismissing the native share sheet is not a failure.
        if ((error as DOMException | null)?.name === "AbortError") return;
      }
    }

    try {
      await copyToClipboard(url);
      setCopied(true);
    } catch (error) {
      console.error("Could not share job", error);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={t(copied ? "copied" : "shareJob")}
      title={t(copied ? "copied" : "shareJob")}
      className={`${saveButton} border-[#E5E7EB] bg-white`}
    >
      {copied ? (
        <CheckOutlined aria-hidden className="text-base" />
      ) : (
        <ShareAltOutlined aria-hidden className="text-base" />
      )}
      {copied && (
        <span role="status" className="sr-only">
          {t("copied")}
        </span>
      )}
    </button>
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
        <ShareJobButton job={job} />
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
    companyDescriptionEn,
    responsibilities,
    responsibilitiesEn,
    requirements,
    requirementsEn,
    description,
    experience,
    headcount,
    workAddress,
    similarJobs,
  } = detail;
  const title = localizedCatalogText(lang, job.title, job.titleEn);
  const responsibilitiesText = localizedCatalogText(
    lang,
    responsibilities,
    responsibilitiesEn,
  );
  const requirementsText = localizedCatalogText(
    lang,
    requirements,
    requirementsEn,
  );
  const companyIntro = localizedCatalogText(
    lang,
    companyDescription,
    companyDescriptionEn,
  );
  const location =
    job.workType === "remote" ? t("remote") : `${job.city}, ${job.province}`;
  const education = job.educationLevels
    .map((level) => formatEducation(level, lang))
    .join(" / ");
  const languages = formatLanguages(job.languageRequirements, lang);

  const languageNames = job.languageRequirements
    .map(({ language }) => translate(lang, JOB_LANGUAGE_LABELS[language]))
    .join(", ");
  const fact = (icon: ReactNode, text: ReactNode) => (
    <li className={chip}>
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
        <div className="page-wrap px-gutter pt-6 pb-16">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {backLink}
            <p className="m-0 text-sm text-[#64748B]">
              <PostedDate postedAt={job.postedAt} />
            </p>
          </div>
          {/* Left: the job; right: apply and the company, one column wide. */}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="grid min-w-0 gap-6">
              <header>
                <div className="flex min-w-0 items-start gap-4 sm:gap-5">
                  <CompanyLogo company={job.company} large />
                  <div className="min-w-0 flex-1">
                    <h1
                      id="job-title"
                      lang={demo ? undefined : title.language}
                      title={title.text ?? job.title}
                      className="m-0 line-clamp-2 text-[clamp(1.5rem,2.6vw,2.125rem)] leading-tight font-semibold tracking-[-0.02em] wrap-break-word"
                    >
                      {title.text ?? job.title}
                    </h1>
                    <p className="m-0 mt-2 text-base text-[#475569]">
                      <CompanyName
                        company={job.company}
                        verified={demo?.companyVerified}
                      />
                      {job.company.industry && ` · ${job.company.industry}`}
                    </p>
                    <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0 text-[13px]">
                      {fact(<SolutionOutlined />, t(job.jobType))}
                      {fact(
                        <EnvironmentOutlined />,
                        <>
                          {job.workType === "remote"
                            ? location
                            : `${t(job.workType)} · ${job.city}`}
                        </>,
                      )}
                      {(!demo || responsibilitiesText.text) &&
                        fact(
                          <ClockCircleOutlined />,
                          <>
                            {t("experience")}:{" "}
                            {formatExperience(experience, lang)}
                          </>,
                        )}
                      {fact(<BookOutlined />, education || t("notRequired"))}
                      {languages && (
                        // Names only keep the chip short; levels show on hover.
                        <li
                          title={`${t("requiredLanguages")}: ${languages}`}
                          className={chip}
                        >
                          <TranslationOutlined
                            aria-hidden
                            className="text-brand"
                          />
                          <span className="sr-only">
                            {t("requiredLanguages")}: {languages}
                          </span>
                          <span aria-hidden>{languageNames}</span>
                        </li>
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
              </header>

              <div className={`${panel} min-w-0 overflow-hidden`}>
                <p className="m-0 flex items-center gap-2.5 border-0 border-b border-solid border-[#D4E7FA] bg-[#ECF5FF] px-6 py-3 text-sm font-medium text-[#263A53]">
                  <InfoCircleFilled
                    aria-hidden
                    className="text-base text-[#1D5DD8]"
                  />
                  {t("companiesShouldNeverChargeYouAFeeToApplyForAJob")}
                </p>

                <div className="space-y-7 p-6">
                  <section aria-labelledby="job-description">
                    <h2
                      id="job-description"
                      className="m-0 text-xl font-semibold tracking-tight"
                    >
                      {t("jobDescription")}
                    </h2>
                    {description ? (
                      <div className="mt-4 text-[15px] leading-relaxed text-[#334155]">
                        <JobText key={job.id} html={description} />
                      </div>
                    ) : responsibilitiesText.text || requirementsText.text ? (
                      <div className="mt-4 space-y-6 text-[15px] leading-relaxed text-[#334155]">
                        <div>
                          <h3 className="m-0 mb-2 text-base font-semibold text-ink">
                            {t("responsibilities")}
                          </h3>
                          <JobText
                            key={job.id}
                            text={responsibilitiesText.text ?? ""}
                            lang={responsibilitiesText.language}
                          />
                        </div>
                        <div>
                          <h3 className="m-0 mb-2 text-base font-semibold text-ink">
                            {t("requirements")}
                          </h3>
                          <JobText
                            key={job.id}
                            text={requirementsText.text ?? ""}
                            lang={requirementsText.language}
                          />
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
                    <EnvironmentOutlined
                      aria-hidden
                      className="mt-1 text-brand"
                    />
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
              <section
                aria-label={t("aboutTheCompany")}
                className={`${panel} p-6`}
              >
                <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <CompanyLogo company={job.company} />
                    <div className="min-w-0">
                      <h2 className="m-0 text-base font-semibold">
                        <CompanyName
                          company={job.company}
                          verified={demo?.companyVerified}
                        />
                      </h2>
                      <p className="m-0 mt-0.5 flex flex-wrap gap-x-1.5 text-sm text-[#64748B]">
                        {job.company.industry && (
                          <span>{job.company.industry}</span>
                        )}
                        {job.company.industry && job.company.size && (
                          <span aria-hidden>·</span>
                        )}
                        {job.company.size && (
                          <span>
                            {t("companySize")}: {job.company.size}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  {demo ? (
                    <button
                      type="button"
                      disabled
                      className={`${unavailableButton} px-4`}
                    >
                      {t("viewCompany")} <ArrowRightOutlined aria-hidden />
                    </button>
                  ) : (
                    <Link
                      to={`/${lang}/companies/${encodeURIComponent(job.company.id)}`}
                      className="flex h-10 items-center gap-2 rounded-[10px] border border-solid border-[#D6DEEA] bg-white px-4 text-sm font-semibold text-ink no-underline hover:border-brand hover:text-brand"
                    >
                      {t("viewCompany")} <ArrowRightOutlined aria-hidden />
                    </Link>
                  )}
                </div>
                {companyIntro.text && (
                  <p
                    lang={companyIntro.language}
                    className="m-0 mt-4 text-sm leading-relaxed whitespace-pre-wrap text-[#475569]"
                  >
                    {companyIntro.text}
                  </p>
                )}
              </section>
            </div>

            <aside className="grid min-w-0 gap-6 lg:sticky lg:top-[88px]">
              <div
                className={`flex flex-col gap-4 p-6 shadow-[0_12px_32px_-22px_rgba(15,27,61,0.35)] ${panel}`}
              >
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
              {match && <MatchBox match={match} className={panel} />}
            </aside>
          </div>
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
          <ul className="m-0 grid list-none grid-cols-1 gap-5 p-0 md:grid-cols-2 lg:grid-cols-3">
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
