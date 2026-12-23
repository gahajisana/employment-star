import { CheckOutlined, CloseOutlined, MinusOutlined } from "@ant-design/icons";

import { useLang, useT } from "../i18n";
import { formatEducation } from "../jobs/format";
import type { Match } from "./match";

/** Score and all five criteria for job detail. Static on purpose: no motion. */
export function MatchBox({
  match,
  className = "",
}: {
  match: Match;
  className?: string;
}) {
  const t = useT();
  const lang = useLang();
  return (
    <section aria-labelledby="match-score" className={`${className} p-6`}>
      <h2 id="match-score" className="m-0 text-base font-semibold">
        {t("matchScore")}
      </h2>
      <p className="m-0 mt-3 text-2xl font-semibold text-brand">
        {t("scoreMatch", { score: match.score })}
      </p>
      <div
        role="meter"
        aria-labelledby="match-score"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={match.score}
        className="mt-3 h-2 overflow-hidden rounded-full bg-[#EEF2F7]"
      >
        <div className="h-full bg-brand" style={{ width: `${match.score}%` }} />
      </div>
      <ul className="m-0 mt-4 grid list-none gap-2 p-0 text-sm">
        {match.checks.map((check) => (
          <li key={check.criterion} className="flex gap-2 text-[#334155]">
            {check.met ? (
              <CheckOutlined aria-hidden className="mt-0.5 text-[#15803D]" />
            ) : check.met === null ? (
              <MinusOutlined aria-hidden className="mt-0.5 text-[#64748B]" />
            ) : (
              <CloseOutlined aria-hidden className="mt-0.5 text-[#B91C1C]" />
            )}
            {check.key === "requiresLevelOrHigher"
              ? t(check.key, { level: formatEducation(check.vars.level, lang) })
              : t(check.key, "vars" in check ? check.vars : undefined)}
          </li>
        ))}
      </ul>
    </section>
  );
}
