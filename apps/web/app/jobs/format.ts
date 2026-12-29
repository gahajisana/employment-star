import { OPEN_ENDED_YEARS } from "@employment-star/db/types";

import { LOCALES, translate, type Lang } from "../i18n";
import { SALARY_RANGES, type JobsSort, type SalaryRangeId } from "./browse";
import type { JobDetail, JobSummary } from "./jobs.contracts";
import type {
  EducationLevel,
  LanguageRequirement,
  SalaryPeriod,
} from "./types";

const PERIOD_LABELS: Record<SalaryPeriod, "perMonth" | "perYear" | "perHour"> =
  {
    month: "perMonth",
    year: "perYear",
    hour: "perHour",
  };

export const JOB_LANGUAGE_LABELS = { id: "indonesian", en: "english" } as const;
export const JOB_SORT_LABELS = {
  newest: "newest",
  oldest: "oldest",
  highestSalary: "highestMonthlySalary",
  highestListedSalary: "highestSalary",
} as const satisfies Record<JobsSort, string>;

export function formatMoney(value: number, lang: Lang) {
  return `Rp ${new Intl.NumberFormat(LOCALES[lang]).format(value)}`;
}

export function formatSalary(
  {
    salaryMin: min,
    salaryMax: max,
    salaryPeriod,
  }: Pick<JobSummary, "salaryMin" | "salaryMax" | "salaryPeriod">,
  lang: Lang,
) {
  let amount: string;
  if (min !== null && max !== null) {
    amount =
      min === max
        ? formatMoney(min, lang)
        : `${formatMoney(min, lang)} – ${formatMoney(max, lang)}`;
  } else if (min !== null) {
    amount = translate(lang, "fromAmount", { amount: formatMoney(min, lang) });
  } else if (max !== null) {
    amount = translate(lang, "upToAmount", { amount: formatMoney(max, lang) });
  } else {
    return translate(lang, "negotiable");
  }
  return salaryPeriod
    ? `${amount} ${translate(lang, PERIOD_LABELS[salaryPeriod]).toLowerCase()}`
    : amount;
}

export function formatSalaryRange(range: SalaryRangeId, lang: Lang) {
  return formatSalary({ ...SALARY_RANGES[range], salaryPeriod: null }, lang);
}

export function formatEducation(level: EducationLevel, lang: Lang) {
  return translate(
    lang,
    level === "generalDiploma" ? "diplomaLevelNotSpecified" : level,
  );
}

export function formatLanguages(
  requirements: LanguageRequirement[],
  lang: Lang,
) {
  return requirements
    .map(({ language, level }) => {
      const name = translate(lang, JOB_LANGUAGE_LABELS[language]);
      return level ? `${name} (${translate(lang, level)})` : name;
    })
    .join(", ");
}

export function formatExperience(
  experience: JobDetail["experience"],
  lang: Lang,
) {
  if (!experience || experience.maxYears === 0)
    return translate(lang, "freshGraduatesWelcome");
  const { minYears: min, maxYears: max } = experience;
  if (max >= OPEN_ENDED_YEARS)
    return translate(lang, "countYears", { count: `${min}+` });
  return min === max
    ? translate(lang, min === 1 ? "countYear" : "countYears", { count: min })
    : translate(lang, "minMaxYears", { min, max });
}

export function formatPosted(
  postedAt: string | null,
  lang: Lang,
  today: string,
) {
  if (!postedAt) return translate(lang, "postingDateNotAvailable");
  const posted = new Date(`${postedAt}T00:00:00Z`);
  if (!Number.isFinite(posted.getTime()))
    return translate(lang, "postingDateNotAvailable");
  const days =
    (Date.parse(`${today}T00:00:00Z`) - posted.getTime()) / 86_400_000;
  if (days === 0)
    return `${translate(lang, "posted")}: ${translate(lang, "today")}`;
  if (days === 1)
    return `${translate(lang, "posted")}: ${translate(lang, "yesterday")}`;
  if (days > 1 && days <= 30)
    return translate(lang, "postedCountDaysAgo", { count: days });
  const parts = new Intl.DateTimeFormat(LOCALES[lang], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).formatToParts(posted);
  const formatted = ["day", "month", "year"]
    .map((part) => parts.find(({ type }) => type === part)?.value)
    .join(" ");
  return `${translate(lang, "posted")}: ${formatted}`;
}
