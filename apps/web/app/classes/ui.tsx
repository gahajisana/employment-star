import { Link } from "react-router";

import { useLang, useT } from "../i18n";
import { CATEGORY } from "./category";
import type { ClassSummary } from "./classes.server";

/** Static bar: no animation (minimal-motion rule). */
export function ProgressBar({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className="h-1.5 overflow-hidden rounded-full bg-[#EEF2F7]"
    >
      <div
        className="h-full bg-brand"
        style={{ width: `${(done / total) * 100}%` }}
      />
    </div>
  );
}

export function LockIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

/** Class card with its typographic cover; guests see the free-chapters note, members their progress. */
export function ClassCard({ c }: { c: ClassSummary }) {
  const t = useT();
  const lang = useLang();
  const tone = CATEGORY[c.category];
  return (
    <Link
      to={`/${lang}/classes/${c.id}`}
      className="lift group flex h-full flex-col overflow-hidden rounded-2xl border border-solid border-[#E5E7EB] bg-white text-ink no-underline hover:border-[#BFD3FE]"
    >
      <span
        aria-hidden
        className={`relative flex h-[120px] items-end overflow-hidden px-5 pb-3.5 ${tone.tile}`}
      >
        <span
          className="truncate font-serif text-5xl leading-none tracking-[-0.01em] italic"
          style={{ color: tone.icon }}
        >
          {c.cover}
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke={tone.icon}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="absolute top-[18px] right-5 h-6 w-6"
        >
          <path d={tone.glyph} />
        </svg>
      </span>
      <span className="flex grow flex-col gap-2.5 px-5 pt-5 pb-5">
        <span
          className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.tag}`}
        >
          {t(tone.label)}
        </span>
        <span className="text-[19px] leading-snug font-semibold group-hover:text-brand">
          {c.title}
        </span>
        <span className="flex gap-1.5 text-sm text-[#64748B]">
          <span>{t("countChapters", { count: c.chapterCount })}</span>
          <span aria-hidden>·</span>
          <span>{t("aboutMinutesMin", { minutes: c.minutes })}</span>
        </span>
        <span className="mt-auto border-0 border-t border-solid border-[#F1F3F5] pt-3">
          {c.done === null ? (
            <span className="text-[13px] font-semibold text-[#15803D]">
              {t("chapters1And2AreFree")}
            </span>
          ) : (
            <span className="flex flex-col gap-1.5">
              <span className="flex justify-between text-[13px]">
                <span className="font-semibold text-[#334155]">
                  {t("doneOfTotalChaptersDone", {
                    done: c.done,
                    total: c.chapterCount,
                  })}
                </span>
                {c.done > 0 && (
                  <span className="font-semibold text-brand">
                    {t("continue")}
                  </span>
                )}
              </span>
              <ProgressBar
                done={c.done}
                total={c.chapterCount}
                label={c.title}
              />
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
