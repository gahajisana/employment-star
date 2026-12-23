import { env } from "cloudflare:workers";
import { Link, Outlet, useLocation, useParams } from "react-router";

import { loginLink } from "../classes/category";
import { createDb } from "@employment-star/db";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";
import {
  APPLY_THRESHOLD,
  WEIGHTS,
  completeness,
  isPartFilled,
} from "../resume/completeness";
import { requirePageUser } from "../resume/require-user.server";
import { getResume } from "../resume/resume.server";
import { SECTION_IDS, type SectionId } from "../resume/types";
import { Accent, ArrowIcon } from "../resume/ui/editorial";
import { eyebrow, panel, primaryLink } from "../resume/ui/editorial-classes";
import { ResumeDocument } from "../resume/ui/resume-document";
import type { Route } from "./+types/cv-editor";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: translate(lang, "cvEditor") }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  // Guests on the editor's front page see what it offers before logging in;
  // deeper editor pages still send them straight to login.
  const { pathname } = url ?? new URL(request.url);
  if (
    /\/cv-editor(\.data)?\/?$/.test(pathname) &&
    !(await getCurrentUser(request, env))
  )
    return { guest: true as const };
  const user = await requirePageUser(request, params.lang, url);
  const { content, jobIntention, version } = await getResume(
    createDb(env.DB),
    user.id,
  );
  return {
    guest: false as const,
    content,
    email: user.email,
    version,
    filled: SECTION_IDS.map((id) => isPartFilled(content, jobIntention, id)),
    jobIntentionFilled: isPartFilled(content, jobIntention, "jobIntention"),
    ...completeness(content, jobIntention),
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

const PERKS = [
  "fillItInSectionBySectionWithACompletenessScore",
  "downloadACleanAtsFriendlyPdf",
  "everySavedVersionIsKept",
  "applyToJobsWithYourSavedCv",
] as const;

/** Top of a CV page, drawn small; decoration only. */
function CvSketch() {
  const line = "h-1.5 rounded-full bg-[#E2E8F0]";
  return (
    <div
      aria-hidden
      className="flex h-44 items-end justify-center overflow-hidden bg-[linear-gradient(120deg,#E3ECFF,#F4F7FD_55%,#FFEDE8)]"
    >
      <div className="flex h-36 w-56 flex-col gap-4 rounded-t-xl bg-white p-5 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)]">
        <div className="flex items-center gap-3">
          <span className="size-9 flex-none rounded-full bg-[#DCE8FF]" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-2 w-24 rounded-full bg-navy" />
            <span className={`${line} w-16`} />
          </span>
        </div>
        {["w-14", "w-20"].map((width) => (
          <div key={width} className="flex flex-col gap-2">
            <span className={`h-1.5 rounded-full bg-brand ${width}`} />
            <span className={line} />
            <span className={`${line} w-4/5`} />
          </div>
        ))}
      </div>
    </div>
  );
}

function GuestGate() {
  const t = useT();
  const lang = useLang();
  const { pathname } = useLocation();
  return (
    <main className="fill-screen page-wrap grid content-center px-gutter py-8 text-ink">
      <section
        className={`${panel} mx-auto w-full max-w-[460px] overflow-hidden border border-solid border-[#E5E7EB]`}
      >
        <CvSketch />
        <div className="flex flex-col gap-5 p-8">
          <h1 className="m-0 font-[family-name:var(--font-display)] text-[28px] leading-tight font-bold tracking-[-0.02em]">
            <Accent text={t("buildACvThatSReadyToSend")} />
          </h1>
          <p className="m-0 text-[#475569]">
            {t(
              "logInToStartYourCvItSFreeAndYourCvIsSavedToYourAccountSoYouCanEditItAnytime",
            )}
          </p>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {PERKS.map((key) => (
              <li key={key} className="flex items-start gap-2.5 text-[15px]">
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="mt-0.5 h-5 w-5 flex-none"
                  fill="none"
                  stroke="#1E3A8A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                {t(key)}
              </li>
            ))}
          </ul>
          <Link
            to={loginLink(lang, pathname)}
            className={`${primaryLink} mt-2 h-12 justify-center px-5`}
          >
            {t("logIn")}
            <ArrowIcon />
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function CvEditor({ loaderData }: Route.ComponentProps) {
  if (loaderData.guest) return <GuestGate />;
  return <Editor data={loaderData} />;
}

function Editor({
  data,
}: {
  data: Extract<Route.ComponentProps["loaderData"], { guest: false }>;
}) {
  const {
    content,
    email,
    version,
    filled,
    jobIntentionFilled,
    percent,
    missing,
  } = data;
  const t = useT();
  const lang = useLang();
  const { section } = useParams();
  const base = `/${lang}/cv-editor`;
  const ok = percent >= APPLY_THRESHOLD;
  const fillProgress = Math.max(0, Math.min(percent / APPLY_THRESHOLD, 1));
  const fillBackground = ok
    ? "#15803D"
    : `linear-gradient(90deg, #DC2626 0%, hsl(${55 * fillProgress} 90% ${40 + 10 * fillProgress}%) 100%)`;
  const next =
    missing.find((p): p is SectionId => p !== "jobIntention") ?? SECTION_IDS[0];

  const status = (done: boolean, gain: number) =>
    done ? (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        role="img"
        aria-label={t("filled")}
        className="flex-none"
      >
        <rect x="2" y="2" width="20" height="20" fill="#1E3A8A" />
        <path
          d="M7.5 12.5l3 3 6-6.5"
          fill="none"
          stroke="#fff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ) : (
      <span className="text-xs font-semibold text-[#1E3A8A] tabular-nums">
        +{gain}%<span className="sr-only"> {t("notFilled")}</span>
      </span>
    );
  const row =
    "flex min-h-11 items-center gap-3 rounded-[10px] px-3 no-underline focus-visible:outline-2 focus-visible:outline-[#1E3A8A]";

  return (
    <main className="page-wrap flex flex-col gap-6 px-gutter py-8 text-ink">
      <h1 className="sr-only">{t("cvEditor")}</h1>
      <div className="flex flex-col items-start gap-6 lg:flex-row lg:flex-wrap xl:flex-nowrap">
        <aside
          className={`${section ? "hidden lg:flex" : "flex"} w-full flex-none flex-col gap-4 lg:w-[300px]`}
        >
          <section className={`${panel} flex flex-col gap-3 p-5`}>
            <div className="flex items-baseline justify-between">
              <h2 className={eyebrow}>{t("resumeCompleteness")}</h2>
              <span className="font-[family-name:var(--font-display)] text-[28px] leading-none font-bold tracking-[-0.02em] tabular-nums">
                {percent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t("resumeCompleteness")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="relative h-1.5 bg-[#EEF1F6]"
            >
              <div
                className="absolute inset-y-0 left-0"
                style={{ width: `${percent}%`, background: fillBackground }}
              />
              <div
                aria-hidden
                className="absolute -top-1 -bottom-1 w-0.5 bg-navy"
                style={{ left: `${APPLY_THRESHOLD}%` }}
              />
            </div>
            {!ok && (
              <p className="m-0 text-sm font-semibold text-[#92400E]">
                {t("completeAtLeastPercentOfYourResumeToApply", {
                  percent: APPLY_THRESHOLD,
                })}
              </p>
            )}
          </section>

          <nav
            aria-label={t("resume")}
            className={`${panel} flex flex-col gap-0.5 p-3`}
          >
            <div className="flex items-baseline justify-between px-3 pt-1 pb-2">
              <h2 className={eyebrow}>{t("resume")}</h2>
              <span className="text-xs text-[#64748B]">
                {t("filledOfTotalFilled", {
                  filled: filled.filter(Boolean).length,
                  total: SECTION_IDS.length,
                })}
              </span>
            </div>
            {SECTION_IDS.map((id, i) => (
              <Link
                key={id}
                to={`${base}/${id}`}
                aria-current={id === section ? "page" : undefined}
                className={`${row} ${id === section ? "bg-[#EEF1F6] font-semibold text-[#1E3A8A]" : "text-[#374151] hover:bg-page"}`}
              >
                <span className="w-5 text-xs text-[#94A3B8] tabular-nums">
                  {pad(i + 1)}
                </span>
                <span className="min-w-0 flex-1">{t(id)}</span>
                {status(filled[i], WEIGHTS[id])}
              </Link>
            ))}
            <div className="mx-3 my-1.5 h-px bg-[#EEF1F6]" />
            <Link
              to={`/${lang}/profile`}
              className={`${row} text-[#374151] hover:bg-page`}
            >
              <span aria-hidden className="w-5 text-xs text-[#94A3B8]">
                ↗
              </span>
              <span className="min-w-0 flex-1">
                {t("jobIntention")}{" "}
                <span className="text-xs text-[#64748B]">{t("inProfile")}</span>
              </span>
              {status(jobIntentionFilled, WEIGHTS.jobIntention)}
            </Link>
          </nav>
        </aside>

        <section className={`${panel} w-full min-w-0 flex-1 p-6 md:p-8`}>
          {section ? (
            <>
              <Link
                to={base}
                className="mb-5 inline-block text-sm font-semibold text-[#64748B] no-underline lg:hidden"
              >
                ← {t("allSections")}
              </Link>
              <Outlet />
            </>
          ) : (
            <div className="flex flex-col items-start gap-4">
              <h2 className="m-0 font-[family-name:var(--font-display)] text-[28px] leading-tight font-bold tracking-[-0.02em]">
                <Accent text={t("getStarted")} />
              </h2>
              <p className="m-0 max-w-[460px] text-[#64748B]">
                {t("pickASectionToStartEachOneAddsToYourCompleteness")}
              </p>
              <Link to={`${base}/${next}`} className={primaryLink}>
                {t(next)}
                <span className="text-xs font-semibold opacity-80">
                  +{WEIGHTS[next]}%
                </span>
                <ArrowIcon />
              </Link>
            </div>
          )}
        </section>

        <aside
          aria-label={t("preview")}
          className="flex w-full flex-col gap-3 xl:w-[400px] xl:flex-none"
        >
          {/* Thumbnail only on wide screens; below xl this aside holds just the actions. */}
          <div className="hidden flex-col gap-3 xl:flex">
            <h2 className={eyebrow}>{t("preview")}</h2>
            {/* Half-size copy of the real document, so it matches the full preview. */}
            <div className="[zoom:0.5]">
              <ResumeDocument
                content={content}
                email={email}
                highlight={SECTION_IDS.find((id) => id === section)}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-5">
            {version > 0 && (
              <span className="text-sm text-[#64748B]">
                {t("versionNumber", { number: version })}
              </span>
            )}
            <Link
              to={`${base}/history`}
              className="text-sm font-semibold text-[#1E3A8A] no-underline hover:underline"
            >
              {t("versionHistory")}
            </Link>
            <Link to={`${base}/preview`} className={primaryLink}>
              {t("preview")}
              <ArrowIcon />
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
