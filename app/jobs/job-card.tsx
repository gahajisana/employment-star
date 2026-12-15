import { ArrowRightOutlined } from "@ant-design/icons";
import { useId, type ReactNode } from "react";
import { Link, type To } from "react-router";

import { localizedCatalogText, useLang, useT } from "../i18n";
import { CompanyLogo } from "./company-logo";
import { formatSalary } from "./format";
import type { JobSummary } from "./jobs.contracts";
import { PostedDate } from "./posted-date";
import { useToday } from "./today";
import type { JobType } from "./types";

/** Job-type colour: the card's top line and its label. Blue stays the only action colour. */
const TYPE_TONES: Record<JobType, { line: string; label: string }> = {
  fullTime: { line: "bg-brand", label: "bg-brand-soft text-brand-dark" },
  partTime: { line: "bg-teal", label: "bg-teal-soft text-[#0F766E]" },
  internship: { line: "bg-violet", label: "bg-violet-soft text-[#6D28D9]" },
  contract: { line: "bg-amber", label: "bg-amber-soft text-[#B45309]" },
};

export function JobCard({
  job,
  to,
  footer,
}: {
  job: JobSummary;
  to: To;
  /** Extra line under the pay row, e.g. the match score. */
  footer?: ReactNode;
}) {
  const t = useT();
  const lang = useLang();
  const today = useToday();
  const tone = TYPE_TONES[job.jobType];
  // "New" for jobs posted today or yesterday.
  const isNew =
    !!job.postedAt &&
    Date.parse(today) - Date.parse(job.postedAt) <= 86_400_000;
  const place = job.workType === "remote" ? t("remote") : job.city;
  const title = localizedCatalogText(lang, job.title, job.titleEn);
  const id = useId();

  return (
    <Link
      to={to}
      // Name the link by its title; the rest of the card is its description.
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-company ${id}-meta ${id}-pay`}
      className="group relative flex h-full flex-col gap-5 overflow-hidden rounded-2xl border border-solid border-[#E5E7EB] bg-white px-6 pt-6 pb-5 text-ink no-underline transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-0.75 hover:border-[#BFD3FE] hover:shadow-[0_18px_36px_-24px_rgba(15,23,42,0.35)] focus-visible:-translate-y-0.75 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:px-7"
    >
      <span
        aria-hidden
        className={`absolute top-0 left-0 h-1 w-14 transition-[width] duration-500 ease-out group-hover:w-full motion-reduce:transition-none ${tone.line}`}
      />
      <span className="flex items-center gap-3.5">
        <CompanyLogo company={job.company} />
        <span
          id={`${id}-company`}
          className="flex min-w-0 flex-1 flex-col gap-0.5"
        >
          <span className="truncate text-sm font-medium text-[#334155]">
            {job.company.name}
          </span>
          {job.company.industry && (
            <span className="truncate text-[13px] text-[#64748B]">
              {job.company.industry}
            </span>
          )}
        </span>
        {isNew && (
          <span className="self-start rounded-full bg-[#ECFDF3] px-2 py-0.5 text-xs font-medium text-[#15803D]">
            {t("new")}
          </span>
        )}
      </span>
      <span className="flex flex-col gap-2">
        <span
          id={`${id}-title`}
          lang={title.language}
          className="text-lg leading-snug font-semibold tracking-[-0.01em] wrap-break-word transition-colors duration-300 group-hover:text-brand-dark"
        >
          {title.text ?? job.title}
        </span>
        <span id={`${id}-meta`} className="text-sm text-[#475569]">
          {place}
          {job.workType !== "remote" && ` · ${t(job.workType)}`}
          {" · "}
          <PostedDate postedAt={job.postedAt} />
        </span>
      </span>
      <span className="mt-auto flex items-center justify-between gap-4 border-0 border-t border-solid border-[#F1F3F5] pt-4">
        <span
          id={`${id}-pay`}
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
        >
          <span className="text-[15px] font-semibold tabular-nums">
            {formatSalary(job, lang).replaceAll("Rp ", "Rp\u00a0")}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone.label}`}
          >
            {t(job.jobType)}
          </span>
        </span>
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-[#F1F5F9] text-ink transition-[transform,background-color,color] duration-300 group-hover:translate-x-0.75 group-hover:bg-brand group-hover:text-white motion-reduce:transition-none"
        >
          <ArrowRightOutlined />
        </span>
      </span>
      {footer}
    </Link>
  );
}
