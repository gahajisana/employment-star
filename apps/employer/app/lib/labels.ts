import type {
  ApplicationStatus,
  EducationLevel,
  InterviewResult,
  InterviewState,
} from "@employment-star/db/types";

/** shortcut: fixed price and starting balance until the membership page sets them. */
export const UNLOCK_COST = 10;
export const STARTING_POINTS = 100;

export const PAGE_SIZE = 10;
export const SKILLS_MAX = 5;
export const REASON_MAX = 200;

/** Lowest degree of each rank, for the "at least" filter. */
export const EDUCATION_FILTERS = [
  "highSchool",
  "diploma",
  "bachelorSDegree",
  "masterSDegree",
  "doctorate",
] as const satisfies readonly EducationLevel[];

export const INTERVIEW_TABS = [
  "all",
  "scheduled",
  "confirmed",
  "completed",
  "passed",
  "failed",
  "no_show",
  "cancelled",
] as const;
export type InterviewTab = (typeof INTERVIEW_TABS)[number];

/** Badge colours; the text always says the state too. */
export const TONE: Record<
  ApplicationStatus | InterviewState | InterviewResult,
  "blue" | "amber" | "teal" | "red" | "grey"
> = {
  delivered: "blue",
  pending: "amber",
  interview_invited: "teal",
  not_suitable: "grey",
  scheduled: "blue",
  rescheduled: "blue",
  confirmed: "teal",
  completed: "grey",
  cancelled: "grey",
  passed: "teal",
  failed: "red",
  no_show: "red",
};

export function paginate<T>(rows: T[], params: URLSearchParams) {
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const asked = Math.trunc(Number(params.get("page")));
  const page = Math.min(Math.max(asked || 1, 1), pages);
  return {
    rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: rows.length,
    page,
    pages,
  };
}
