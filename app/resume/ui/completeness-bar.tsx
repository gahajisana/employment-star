import { Link } from "react-router";

import { useLang, useT } from "../../i18n";
import { APPLY_THRESHOLD, type CompletenessPart } from "../completeness";

/** Résumé completeness with the 70% apply mark (F18): amber below, green at or above. */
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
  return (
    <section className="flex flex-col gap-3 rounded-[14px] border border-solid border-[#DDE3EA] bg-white p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-[15px] font-bold">{t("resumeCompleteness")}</h2>
        <span className="text-xl font-extrabold tabular-nums">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={t("resumeCompleteness")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="relative h-2 rounded-full bg-[#F1F2F4]"
      >
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${ok ? "bg-[#15803D]" : "bg-[#D97706]"}`}
          style={{ width: `${percent}%` }}
        />
        <div
          aria-hidden
          className="absolute -top-1 -bottom-1 w-0.5 rounded bg-[#1F2937]"
          style={{ left: `${APPLY_THRESHOLD}%` }}
        />
      </div>
      {!ok && (
        <div className="rounded-xl bg-[#FFF7E6] px-3.5 py-3 text-sm text-[#92400E]">
          <p className="m-0">
            {t("completeAtLeastPercentOfYourResumeToApply", {
              percent: APPLY_THRESHOLD,
            })}
          </p>
          {missing.length > 0 && (
            <p className="m-0 mt-1">
              {t("missingSections")}:{" "}
              {missing.map((part, i) => (
                <span key={part}>
                  {i > 0 && ", "}
                  {part === "jobIntention" ? (
                    <Link to={`/${lang}/profile`}>{t(part)}</Link>
                  ) : (
                    t(part)
                  )}
                </span>
              ))}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
