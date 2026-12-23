import { Link } from "react-router";

import { useLang, useT } from "../../i18n";
import {
  APPLY_THRESHOLD,
  type CompletenessPart,
  WEIGHTS,
} from "../completeness";

const ROW =
  "flex justify-between rounded-[10px] bg-[#F7F8FC] px-3 py-2.5 text-sm text-ink no-underline hover:text-[#1E3A8A]";

/** Résumé completeness with the 70% apply mark (F18) and the two biggest gaps. */
export function CompletenessBar({
  percent,
  missing,
}: {
  percent: number;
  missing: CompletenessPart[];
}) {
  const t = useT();
  const lang = useLang();
  const ok = percent >= APPLY_THRESHOLD;
  const gaps = [...missing].sort((a, b) => WEIGHTS[b] - WEIGHTS[a]).slice(0, 2);
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-[22px]">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-[11px] font-bold tracking-[0.12em] text-[#64748B] uppercase">
          {t("resumeCompleteness")}
        </h2>
        <span className="font-[family-name:var(--font-display)] text-[26px] leading-none font-bold text-[#1E3A8A] tabular-nums">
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
          className={`absolute inset-y-0 left-0 ${ok ? "bg-[#15803D]" : "bg-[#1E3A8A]"}`}
          style={{ width: `${percent}%` }}
        />
        <div
          aria-hidden
          className="absolute -top-1 -bottom-1 w-0.5 bg-[#0F172A]"
          style={{ left: `${APPLY_THRESHOLD}%` }}
        />
      </div>
      {!ok && (
        <p className="m-0 text-[13px] font-semibold text-[#92400E]">
          {t("completeAtLeastPercentOfYourResumeToApply", {
            percent: APPLY_THRESHOLD,
          })}
        </p>
      )}
      {gaps.map((part) => (
        <Link
          key={part}
          to={
            part === "jobIntention"
              ? `/${lang}/profile#jobIntention`
              : `/${lang}/cv-editor/${part}`
          }
          className={ROW}
        >
          <span>{t(part)}</span>
          <strong className="text-[#1E3A8A]">+{WEIGHTS[part]}%</strong>
        </Link>
      ))}
      <div className="flex gap-3.5 pt-1 text-sm font-semibold">
        <Link
          to={`/${lang}/cv-editor`}
          className="text-[#1E3A8A] no-underline hover:underline"
        >
          {t("completeYourResume")} <span aria-hidden>→</span>
        </Link>
        <Link
          to={`/${lang}/cv-editor/preview`}
          className="text-[#64748B] no-underline hover:underline"
        >
          {t("preview")}
        </Link>
      </div>
    </section>
  );
}
