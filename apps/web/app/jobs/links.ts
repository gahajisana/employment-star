import type { Lang } from "../i18n";

export const HOME_JOBS_ID = "home-jobs";

export function jobDetailLink(lang: Lang, jobId: string, search: string) {
  return { pathname: `/${lang}/jobs/${encodeURIComponent(jobId)}`, search };
}
