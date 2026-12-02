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

import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { formatPosted, formatSalary } from "../home/search";
import { getDemoJobDetail, type JobSummary } from "../jobs/demo.server";
import { HOME_JOBS_ID, jobDetailLink } from "../jobs/links";
import type { Route } from "./+types/job-detail";

export function loader({ params }: Route.LoaderArgs) {
  const detail = getDemoJobDetail(params.jobId);
  return detail ? { detail } : data({ detail: null }, { status: 404 });
}

export function meta({ params, loaderData }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const title = loaderData?.detail?.job.title ?? translate(lang, "jobNotFound");
  return [{ title: `${title} | Employment Star` }];
}

const container = "mx-auto w-full max-w-[1240px] px-5 pt-7 sm:pt-9";
const panel = "rounded-[20px] border border-[#E5E7EB] bg-white shadow-sm";
const unavailableButton =
  "inline-flex h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] text-sm font-semibold text-[#6B7280]";

function CompanyMark({
  initials,
  large = false,
  muted = false,
}: {
  initials: string;
  large?: boolean;
  muted?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-xl font-extrabold ${
        large ? "size-13 text-lg sm:size-16 sm:text-xl" : "size-10 text-xs"
      } ${muted ? "bg-[#EEF2FF] text-[#1E40AF]" : "bg-[#C93226] text-white"}`}
    >
      {initials}
    </span>
  );
}

function CompanyName({ company }: { company: JobSummary["company"] }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-1.5">
      {company.name}
      {company.verified && (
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
          <CompanyMark initials={job.company.initials} muted />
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
            {t(job.workType)} · {job.city}
          </li>
          <li className="font-bold text-[#1F2937]">
            {formatSalary(job, lang)}
          </li>
        </ul>
      </div>
      <p className="m-0 border-t border-[#E5E7EB] bg-[#F8F9FA] px-4 py-2 text-xs text-[#4B5563]">
        {formatPosted(job.postedDaysAgo, lang)}
      </p>
    </Link>
  );
}

export default function JobDetail() {
  const { detail } = useLoaderData<typeof loader>();
  const lang = useLang();
  const t = useT();
  const { search } = useLocation();
  const backLink = (
    <Link
      to={{ pathname: `/${lang}`, search, hash: `#${HOME_JOBS_ID}` }}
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

  const { job, description, education, languages, similarJobs } = detail;
  const location = `${job.city}, ${job.province}`;

  return (
    <main className={container}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {backLink}
        <p className="m-0 text-xs text-[#4B5563]">
          {formatPosted(job.postedDaysAgo, lang)}
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <article
          aria-labelledby="job-title"
          className={`${panel} min-w-0 overflow-hidden`}
        >
          <header className="flex items-start gap-3 p-5 sm:gap-5 sm:p-8">
            <CompanyMark initials={job.company.initials} large />
            <div className="min-w-0 flex-1">
              <h1
                id="job-title"
                className="m-0 text-[clamp(1.375rem,3vw,1.75rem)] leading-tight font-extrabold tracking-tight wrap-break-word"
              >
                {job.title}
              </h1>
              <p className="m-0 mt-1.5 text-sm font-bold text-[#B3281E]">
                <CompanyName company={job.company} />
              </p>

              <ul className="mt-4 mb-0 list-none space-y-2 p-0 text-sm text-[#4B5563]">
                <li className="flex items-baseline gap-2">
                  <SolutionOutlined aria-hidden />
                  <span>
                    {t(job.jobType)} · {t(education ?? "notRequired")}
                  </span>
                </li>
                <li className="flex items-baseline gap-2">
                  <EnvironmentOutlined aria-hidden />
                  <span>
                    {t(job.workType)} · {location}
                  </span>
                </li>
                {description && (
                  <li className="flex items-baseline gap-2">
                    <ClockCircleOutlined aria-hidden />
                    <span>{t("freshGraduatesWelcome")}</span>
                  </li>
                )}
                <li className="flex items-baseline gap-2">
                  <DollarOutlined aria-hidden />
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="font-extrabold text-[#1F2937]">
                      {formatSalary(job, lang)}
                    </span>
                    <span className="rounded border border-[#E5E7EB] bg-[#F4F5F7] px-1.5 py-0.5 text-xs font-bold">
                      <span className="sr-only">{t("jobLanguage")}: </span>
                      {languages
                        .map((language) => language.toUpperCase())
                        .join(" / ")}
                    </span>
                  </div>
                </li>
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
                  {t("applyNow")}
                </button>
              </div>
              <p className="m-0 mt-3 text-xs leading-relaxed text-[#4B5563]">
                {t(
                  "theseAreSampleListingsApplicationsAndLiveCompanyDataWillBeConnectedLater",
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
              {description ? (
                <div className="mt-4 space-y-5 text-sm leading-relaxed text-[#4B5563]">
                  <div>
                    <h3 className="m-0 mb-1.5 font-bold text-[#1F2937]">
                      {t("responsibilities")}
                    </h3>
                    <p lang="id" className="m-0">
                      {description.responsibilities}
                    </p>
                  </div>
                  <div>
                    <h3 className="m-0 mb-1.5 font-bold text-[#1F2937]">
                      {t("requirements")}
                    </h3>
                    <p lang="id" className="m-0">
                      {description.requirements}
                    </p>
                    <ul
                      aria-label={t("skillsRequired")}
                      className="mt-3 mb-0 flex list-none flex-wrap gap-2 p-0"
                    >
                      {description.skills.map((skill) => (
                        <li
                          key={skill}
                          className="rounded-full bg-[#F4F5F7] px-2.5 py-0.5 text-xs font-semibold"
                        >
                          {skill}
                        </li>
                      ))}
                    </ul>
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
            </section>
          </div>
        </article>

        <aside className="grid min-w-0 gap-5">
          <section aria-label={t("aboutTheCompany")} className={`${panel} p-5`}>
            <div className="flex items-center gap-3">
              <CompanyMark initials={job.company.initials} />
              <div className="min-w-0">
                <h2 className="m-0 text-base font-extrabold">
                  <CompanyName company={job.company} />
                </h2>
                {job.company.industry && (
                  <p className="m-0 mt-0.5 text-sm text-[#4B5563]">
                    {job.company.industry}
                  </p>
                )}
              </div>
            </div>
            {job.company.description && (
              <p
                lang="id"
                className="m-0 mt-4 text-sm leading-relaxed text-[#4B5563]"
              >
                {job.company.description}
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
        </aside>
      </div>
    </main>
  );
}
