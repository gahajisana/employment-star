import { Link, useLocation } from "react-router";

import { Star } from "../components/site-header";
import { useLang, useT } from "../i18n";
import { CompanyLogo } from "../jobs/company-logo";
import { formatSalary } from "../jobs/format";
import { jobDetailLink } from "../jobs/links";
import type { Recommendation } from "./recommendations.server";

/** Home "Recommended jobs" rows from smart matching. Static score: no motion. */
export function MatchList({
  items,
  className = "",
}: {
  items: Recommendation[];
  className?: string;
}) {
  const t = useT();
  const lang = useLang();
  const { search } = useLocation();
  return (
    <ul className={`m-0 list-none overflow-hidden p-0 ${className}`}>
      {items.map(({ job, match }) => (
        <li
          key={job.id}
          className="border-0 border-b border-solid border-[#F1F2F4] last:border-b-0"
        >
          <Link
            to={jobDetailLink(lang, job.id, search)}
            className="group grid grid-cols-[48px_1fr] items-center gap-x-4 gap-y-3 px-5 py-5 text-ink no-underline transition-colors hover:bg-page md:grid-cols-[48px_1fr_auto] md:px-7"
          >
            <CompanyLogo company={job.company} />
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[17px] font-semibold group-hover:text-brand">
                {(lang === "en" && job.titleEn) || job.title}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6B7280]">
                <span className="font-semibold text-[#374151]">
                  {job.company.name}
                </span>
                <span>
                  {job.workType === "remote" ? t("remote") : job.city}
                </span>
                <span>{t(job.jobType)}</span>
              </span>
              {match.reasons.map((key) => (
                <span
                  key={key}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]"
                >
                  <Star className="h-3.5 w-3.5" />
                  {t(key)}
                </span>
              ))}
            </span>
            <span className="col-start-2 flex flex-col gap-1 md:col-start-auto md:items-end">
              <span className="self-start rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-dark md:self-end">
                {t("scoreMatch", { score: match.score })}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {formatSalary(job, lang)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
