import { env } from "cloudflare:workers";
import { Link, useLoaderData, useSearchParams } from "react-router";

import { listApplications } from "../applications/applications.server";
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from "../applications/types";
import { createDb } from "../db/index.server";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  translate,
  useLang,
  useT,
  type MessageKey,
} from "../i18n";
import { jobDetailLink } from "../jobs/links";
import { JobsLoadError } from "../jobs/load-error";
import { requirePageUser } from "../resume/require-user.server";
import type { Route } from "./+types/applications";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "myApplications")} | Employment Star` }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const statusParam = url.searchParams.get("status");
  const status = (APPLICATION_STATUSES as readonly string[]).includes(
    statusParam ?? "",
  )
    ? (statusParam as ApplicationStatus)
    : undefined;
  const cursor = url.searchParams.get("cursor") ?? undefined;

  const db = createDb(env.DB);
  const page = await listApplications(db, user.id, { status, cursor });
  return { status: status ?? null, ...page };
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadApplications" />;
}

const STATUS_KEY: Record<ApplicationStatus, MessageKey> = {
  delivered: "delivered",
  pending: "pending",
  interview_invited: "interviewInvited",
  not_suitable: "notSuitable",
};

/** Status as text AND colour, never colour alone (P10). */
const STATUS_STYLE: Record<ApplicationStatus, string> = {
  delivered: "bg-[#EFF6FF] text-[#1D4ED8]",
  pending: "bg-[#FFFBEB] text-[#92400E]",
  interview_invited: "bg-[#F0FDF4] text-[#15803D]",
  not_suitable: "bg-[#FEF2F2] text-[#B91C1C]",
};

export default function MyApplications() {
  const { status, items, nextCursor } = useLoaderData<typeof loader>();
  const t = useT();
  const lang = useLang();
  const [searchParams] = useSearchParams();
  const fmt = (d: string | Date) =>
    new Intl.DateTimeFormat(LOCALES[lang], {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(d));

  const filterLink = (s: ApplicationStatus | null) => {
    const q = new URLSearchParams();
    if (s) q.set("status", s);
    return `?${q}`;
  };

  return (
    <main className="page-wrap px-gutter pt-7 sm:pt-9">
      <h1 className="m-0 mb-5 text-2xl font-bold">{t("myApplications")}</h1>

      <nav aria-label={t("status")} className="mb-5 flex flex-wrap gap-2">
        {([null, ...APPLICATION_STATUSES] as const).map((s) => {
          const active = s === status;
          return (
            <Link
              key={s ?? "all"}
              to={filterLink(s)}
              aria-current={active ? "true" : undefined}
              className={`rounded-full border border-solid px-3.5 py-1.5 text-sm no-underline ${
                active
                  ? "border-brand bg-brand text-white"
                  : "border-[#E5E7EB] bg-white text-ink hover:border-brand"
              }`}
            >
              {s ? t(STATUS_KEY[s]) : t("all")}
            </Link>
          );
        })}
      </nav>

      {items.length === 0 ? (
        <section className="rounded-2xl border border-solid border-[#E5E7EB] bg-white p-[22px] text-center">
          <p className="m-0 mb-4 text-sm text-[#64748B]">
            {t("youHaveNotAppliedToAnyJobsYet")}
          </p>
          <Link
            to={`/${lang}`}
            className="inline-flex h-11 items-center rounded-[10px] bg-brand px-6 text-sm font-medium text-white no-underline"
          >
            {t("browseJobs")}
          </Link>
        </section>
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  to={jobDetailLink(lang, item.job.id, "")}
                  className="flex flex-col gap-2 rounded-2xl border border-solid border-[#E5E7EB] bg-white p-4 text-ink no-underline hover:border-brand sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="m-0 text-base font-semibold">
                      {item.job.title}
                    </p>
                    <p className="m-0 text-sm text-[#64748B]">
                      {item.job.company} · {item.job.city}
                    </p>
                    <p className="m-0 mt-1 text-xs text-[#64748B]">
                      {t("appliedOn")} {fmt(item.createdAt)} · {t("updated")}{" "}
                      {fmt(item.updatedAt)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center self-start rounded-full px-3 py-1 text-xs font-bold sm:self-center ${STATUS_STYLE[item.status]}`}
                  >
                    {t(STATUS_KEY[item.status])}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {nextCursor && (
            <Link
              to={(() => {
                const q = new URLSearchParams(searchParams);
                q.set("cursor", nextCursor);
                return `?${q}`;
              })()}
              className="mt-5 inline-flex h-11 items-center rounded-[10px] border border-solid border-[#E5E7EB] bg-white px-6 text-sm font-medium text-ink no-underline hover:border-brand"
            >
              {t("loadMore")}
            </Link>
          )}
        </>
      )}
    </main>
  );
}
