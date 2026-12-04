import { env } from "cloudflare:workers";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BookOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  EnvironmentOutlined,
  InfoCircleFilled,
  SafetyCertificateFilled,
  ShareAltOutlined,
  SolutionOutlined,
} from "@ant-design/icons";
import { data, Link, useLoaderData, useLocation } from "react-router";

import { createDb } from "../db/index.server";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  translate,
  useLang,
  useT,
} from "../i18n";
import { getJobDetail } from "../jobs/catalog.server";
import { CompanyLogo } from "../jobs/company-logo";
import { getDemoJobDetail } from "../jobs/demo.server";
import {
  formatEducation,
  formatExperience,
  formatLanguages,
  formatSalary,
} from "../jobs/format";
import { JobText } from "../jobs/job-text";
import type { JobSummary } from "../jobs/jobs.contracts";
import { jobDetailLink } from "../jobs/links";
import { JobsLoadError } from "../jobs/load-error";
import { PostedDate } from "../jobs/posted-date";
import type { Route } from "./+types/job-detail";

export async function loader({ params }: Route.LoaderArgs) {
  const demo = getDemoJobDetail(params.jobId);
  if (demo) return demo;
  const detail = await getJobDetail(createDb(env.DB), params.jobId);
  return detail
    ? { detail, demo: null }
    : data({ detail: null, demo: null }, { status: 404 });
}

export function meta({ params, loaderData }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const title = loaderData?.detail?.job.title ?? translate(lang, "jobNotFound");
  return [{ title: `${title} | Employment Star` }];
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadThisJob" />;
}

const container = "mx-auto w-full max-w-[1240px] px-5 pt-7 sm:pt-9";
const panel = "rounded-[20px] border border-[#E5E7EB] bg-white shadow-sm";
const unavailableButton =
  "inline-flex h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] text-sm font-semibold text-[#6B7280]";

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

function SimilarJob({ job, search }: { job: JobSummary; search: string }) {
  const lang = useLang();
  const t = useT();
  return (
    <Link
      to={jobDetailLink(lang, job.id, search)}
      aria-label={job.title}
      className="group block overflow-hidden rounded-xl border border-[#E5E7EB] no-underline transition-colors hover:border-[#A8B4C2]"
    >
      <div className="p-4">
        <div className="mb-3 flex items-start gap-3">
          <CompanyLogo company={job.company} muted />
          <div className="min-w-0">
            <h3 className="m-0 text-sm font-extrabold wrap-break-word text-[#1F2937] group-hover:underline">
              {job.title}
            </h3>
            <p className="m-0 mt-0.5 text-xs font-semibold text-[#B3281E]">
              <CompanyName company={job.company} />
            </p>
          </div>
        </div>
        <ul className="m-0 list-none space-y-1 p-0 text-xs text-[#4B5563]">
          <li>{t(job.jobType)}</li>
          <li>
            {t(job.workType)}
            {job.workType !== "remote" && ` · ${job.city}, ${job.province}`}
          </li>
          <li className="font-bold text-[#1F2937]">
            {formatSalary(job, lang)}
          </li>
        </ul>
      </div>
      <p className="m-0 border-t border-[#E5E7EB] bg-[#F8F9FA] px-4 py-2 text-xs text-[#4B5563]">
        <PostedDate postedAt={job.postedAt} />
      </p>
    </Link>
  );
}

export default function JobDetail() {
  const { detail, demo } = useLoaderData<typeof loader>();
  const lang = useLang();
  const t = useT();
  const { search } = useLocation();
  const backLink = (
    <Link
      to={{ pathname: `/${lang}/jobs`, search }}
      className="inline-flex items-center gap-2 text-sm font-bold text-[#4B5563] no-underline hover:text-[#1F2937] hover:underline"
    >
      <ArrowLeftOutlined aria-hidden />
      {t("backToJobs")}
    </Link>
  );

  if (!detail) {
    return (
      <main className={container}>
        <section className={`${panel} p-6 sm:p-8`}>
          <h1 className="m-0 text-2xl font-extrabold">{t("jobNotFound")}</h1>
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

  return (
    <main className={container}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {backLink}
        <p className="m-0 text-xs text-[#4B5563]">
          <PostedDate postedAt={job.postedAt} />
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <article
          aria-labelledby="job-title"
          className={`${panel} min-w-0 overflow-hidden`}
        >
          <header className="flex items-start gap-3 p-5 sm:gap-5 sm:p-8">
            <CompanyLogo company={job.company} large />
            <div className="min-w-0 flex-1">
              <h1
                id="job-title"
                lang={demo ? undefined : "id"}
                title={job.title}
                className="m-0 line-clamp-2 text-[clamp(1.375rem,3vw,1.75rem)] leading-tight font-extrabold tracking-tight wrap-break-word"
              >
                {job.title}
              </h1>
              <p className="m-0 mt-1.5 text-sm font-bold text-[#B3281E]">
                <CompanyName
                  company={job.company}
                  verified={demo?.companyVerified}
                />
              </p>

              <ul className="mt-4 mb-0 list-none space-y-2 p-0 text-sm text-[#4B5563]">
                <li className="flex items-baseline gap-2">
                  <SolutionOutlined aria-hidden />
                  <span>
                    {t(job.jobType)} · {education || t("notRequired")}
                  </span>
                </li>
                <li className="flex items-baseline gap-2">
                  <EnvironmentOutlined aria-hidden />
                  <span>
                    {job.workType !== "remote" && `${t(job.workType)} · `}
                    {location}
                  </span>
                </li>
                {(!demo || responsibilities) && (
                  <li className="flex items-baseline gap-2">
                    <ClockCircleOutlined aria-hidden />
                    <span>
                      {t("experience")}: {formatExperience(experience, lang)}
                    </span>
                  </li>
                )}
                <li className="flex items-baseline gap-2">
                  <DollarOutlined aria-hidden />
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="font-extrabold text-[#1F2937]">
                      {formatSalary(job, lang)}
                    </span>
                  </div>
                </li>
                {languages && (
                  <li className="font-semibold">
                    {t("requiredLanguages")}: {languages}
                  </li>
                )}
                {headcount !== null && (
                  <li>
                    {t("numberOfOpenings")}:{" "}
                    {new Intl.NumberFormat(LOCALES[lang]).format(headcount)}
                  </li>
                )}
              </ul>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled
                  aria-label={t("saveJob")}
                  className={`${unavailableButton} w-11`}
                >
                  <BookOutlined aria-hidden className="text-base" />
                </button>
                <button
                  type="button"
                  disabled
                  aria-label={t("shareJob")}
                  className={`${unavailableButton} w-11`}
                >
                  <ShareAltOutlined aria-hidden className="text-base" />
                </button>
                <button
                  type="button"
                  disabled
                  className="h-11 cursor-not-allowed rounded-xl bg-[#FCE4E1] px-5 text-sm font-extrabold text-[#9E2C22] sm:px-8"
                >
                  {t(job.status === "closed" ? "jobClosed" : "applyNow")}
                </button>
              </div>
              <p className="m-0 mt-3 text-xs leading-relaxed text-[#4B5563]">
                {demo ? (
                  t(
                    "theseAreSampleListingsApplicationsAndLiveCompanyDataWillBeConnectedLater",
                  )
                ) : (
                  <>
                    {job.status === null &&
                      `${t("vacancyStatusNotConfirmed")} `}
                    {t("applicationsAreNotAvailableHereYet")}
                  </>
                )}
              </p>
            </div>
          </header>

          <p className="m-0 flex items-center gap-2.5 border-y border-[#D4E7FA] bg-[#ECF5FF] px-5 py-3 text-sm font-semibold text-[#263A53] sm:px-8">
            <InfoCircleFilled
              aria-hidden
              className="text-base text-[#1D5DD8]"
            />
            {t("companiesShouldNeverChargeYouAFeeToApplyForAJob")}
          </p>

          <div className="space-y-7 p-5 sm:p-8">
            <section aria-labelledby="job-description">
              <h2
                id="job-description"
                className="m-0 text-lg font-extrabold tracking-tight"
              >
                {t("jobDescription")}
              </h2>
              {responsibilities || requirements ? (
                <div className="mt-4 space-y-5 text-sm leading-relaxed text-[#4B5563]">
                  <div>
                    <h3 className="m-0 mb-1.5 font-bold text-[#1F2937]">
                      {t("responsibilities")}
                    </h3>
                    <JobText key={job.id} text={responsibilities} />
                  </div>
                  <div>
                    <h3 className="m-0 mb-1.5 font-bold text-[#1F2937]">
                      {t("requirements")}
                    </h3>
                    <JobText key={job.id} text={requirements} />
                    {demo && demo.skills.length > 0 && (
                      <ul
                        aria-label={t("skillsRequired")}
                        className="mt-3 mb-0 flex list-none flex-wrap gap-2 p-0"
                      >
                        {demo.skills.map((skill) => (
                          <li
                            key={skill}
                            className="rounded-full bg-[#F4F5F7] px-2.5 py-0.5 text-xs font-semibold"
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
              className="rounded-xl bg-[#F4F5F7] px-4 py-3.5"
            >
              <h2
                id="job-location"
                className="m-0 text-xs font-bold tracking-wide text-[#4B5563] uppercase"
              >
                {t("workLocation")}
              </h2>
              <p className="m-0 mt-1 text-sm font-semibold">{location}</p>
              {workAddress && <p className="m-0 mt-1 text-sm">{workAddress}</p>}
            </section>
          </div>
        </article>

        <aside className="grid min-w-0 gap-5">
          <section aria-label={t("aboutTheCompany")} className={`${panel} p-5`}>
            <div className="flex items-center gap-3">
              <CompanyLogo company={job.company} />
              <div className="min-w-0">
                <h2 className="m-0 text-base font-extrabold">
                  <CompanyName
                    company={job.company}
                    verified={demo?.companyVerified}
                  />
                </h2>
                {job.company.industry && (
                  <p className="m-0 mt-0.5 text-sm text-[#4B5563]">
                    {job.company.industry}
                  </p>
                )}
                {job.company.size && (
                  <p className="m-0 mt-0.5 text-xs text-[#4B5563]">
                    {t("companySize")}: {job.company.size}
                  </p>
                )}
              </div>
            </div>
            {companyDescription && (
              <p
                lang="id"
                className="m-0 mt-4 text-sm leading-relaxed whitespace-pre-wrap text-[#4B5563]"
              >
                {companyDescription}
              </p>
            )}
            <button
              type="button"
              disabled
              className={`${unavailableButton} mt-4 w-full px-4`}
            >
              {t("viewCompany")} <ArrowRightOutlined aria-hidden />
            </button>
          </section>

          {similarJobs.length > 0 && (
            <section aria-labelledby="similar-jobs" className={`${panel} p-5`}>
              <h2
                id="similar-jobs"
                className="m-0 mb-4 text-lg font-extrabold tracking-tight"
              >
                {t("similarJobs")}
              </h2>
              <ul className="m-0 list-none space-y-3 p-0">
                {similarJobs.map((otherJob) => (
                  <li key={otherJob.id}>
                    <SimilarJob job={otherJob} search={search} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
