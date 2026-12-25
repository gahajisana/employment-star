import { env } from "cloudflare:workers";
import { data, Form, Link, useLocation } from "react-router";

import { createDb } from "@employment-star/db";

import { getPoints } from "../lib/applicants.server";
import { formatSchedule, requireLang, translator, useLang } from "../lib/i18n";
import { wallClock } from "../lib/interview";
import {
  listInterviews,
  parseInterviewFilters,
} from "../lib/interviews.server";
import { paginate } from "../lib/labels";
import { Badge, Page, PageErrorBoundary, Pager } from "../lib/page";
import { listMyPositions } from "../lib/positions.server";
import { requireApplicantAccess } from "../lib/session.server";
import type { Route } from "./+types/interviews";

export function meta({ params }: Route.MetaArgs) {
  const t = translator(params.lang === "id" ? "id" : "en");
  return [{ title: `${t("interviews")} · Employment Star` }];
}

/** Today and this Monday to Sunday, in Jakarta. */
function dateShortcuts(now: Date) {
  const today = wallClock(now, "WIB");
  const day = (offset: number) =>
    new Date(today.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const monday = -((today.getUTCDay() + 6) % 7);
  return { today: day(0), monday: day(monday), sunday: day(monday + 6) };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  requireLang(params.lang);
  const employer = await requireApplicantAccess(request, env);
  const db = createDb(env.DB);
  const query = new URL(request.url).searchParams;
  const filters = parseInterviewFilters(query);
  const [positions, interviews, points] = await Promise.all([
    listMyPositions(db, employer.id),
    listInterviews(db, employer.id, filters),
    getPoints(db, employer.id),
  ]);
  return data(
    {
      account: { email: employer.email, points },
      positions: positions
        .filter((job) => job.applicants > 0)
        .map(({ id, title }) => ({ id, title })),
      filters,
      tabs: interviews.tabs,
      dates: dateShortcuts(new Date()),
      sent: query.has("sent"),
      ...paginate(interviews.rows, query),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export { PageErrorBoundary as ErrorBoundary };

export default function Interviews({ loaderData }: Route.ComponentProps) {
  const { account, positions, filters, tabs, dates, rows, page, pages } =
    loaderData;
  const lang = useLang();
  const t = translator(lang);
  const { pathname, search } = useLocation();
  const withParams = (changes: Record<string, string>) => {
    const params = new URLSearchParams(search);
    params.delete("page");
    params.delete("sent");
    for (const [key, value] of Object.entries(changes)) params.set(key, value);
    return `?${params}`;
  };
  const filtered = Boolean(
    filters.tab !== "all" ||
    filters.q ||
    filters.job ||
    filters.from ||
    filters.to,
  );

  return (
    <Page account={account}>
      <header className="title">
        <h1>{t("interviews")}</h1>
        <p>{t("interviewsIntro")}</p>
      </header>
      {loaderData.sent ? (
        <p className="banner banner-ok" role="status">
          {t("invitationSent")}
        </p>
      ) : null}
      <nav className="tabs" aria-label={t("status")}>
        {tabs.map(({ tab, count }) => (
          <Link
            key={tab}
            to={withParams({ tab })}
            aria-current={tab === filters.tab ? "page" : undefined}
          >
            {t(tab)} <span>{count}</span>
          </Link>
        ))}
      </nav>

      <section className="card" aria-label={t("filter")}>
        {/* Remount on a new filter so "Clear all" also resets the inputs. */}
        <Form method="get" className="filters" key={JSON.stringify(filters)}>
          <input type="hidden" name="tab" value={filters.tab} />
          <label className="field wide">
            <span>{t("searchCandidate")}</span>
            <input
              type="search"
              name="q"
              maxLength={50}
              defaultValue={filters.q}
              placeholder={t("candidateName")}
            />
          </label>
          <label className="field">
            <span>{t("position")}</span>
            <select name="job" defaultValue={filters.job}>
              <option value="">{t("allPositions")}</option>
              {positions.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("fromDate")}</span>
            <input type="date" name="from" defaultValue={filters.from} />
          </label>
          <label className="field">
            <span>{t("toDate")}</span>
            <input type="date" name="to" defaultValue={filters.to} />
          </label>
          <div className="actions">
            <button type="submit" className="primary">
              {t("applyFilter")}
            </button>
            <Link
              className="button ghost"
              to={withParams({ from: dates.today, to: dates.today })}
            >
              {t("today")}
            </Link>
            <Link
              className="button ghost"
              to={withParams({ from: dates.monday, to: dates.sunday })}
            >
              {t("thisWeek")}
            </Link>
            {filtered ? <Link to={pathname}>{t("clearAll")}</Link> : null}
          </div>
        </Form>
      </section>

      {rows.length === 0 ? (
        <section className="card empty">
          <p>{t(filtered ? "noInterviewsMatch" : "noInterviews")}</p>
          <Link className="button primary" to={`/${lang}/resumes`}>
            {t("viewApplicantCvs")}
          </Link>
        </section>
      ) : (
        <div
          className="card table"
          role="region"
          aria-label={t("interviews")}
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">{t("candidate")}</th>
                <th scope="col">{t("dateAndTime")}</th>
                <th scope="col">{t("format")}</th>
                <th scope="col">{t("status")}</th>
                <th scope="col">{t("result")}</th>
                <th scope="col">{t("offer")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const { day, time } = formatSchedule(
                  lang,
                  row.scheduledAt,
                  row.zone,
                );
                return (
                  <tr key={row.id}>
                    <th scope="row">
                      <Link to={`/${lang}/resumes/${row.id}`}>
                        {row.name ?? t("unnamed")}
                      </Link>
                      <p className="muted">{row.jobTitle}</p>
                    </th>
                    <td>
                      {day}
                      <p className="muted">{time}</p>
                    </td>
                    <td>{t(row.format)}</td>
                    <td>
                      <Badge value={row.state} />
                    </td>
                    <td>
                      {row.state === "cancelled" ? (
                        "–"
                      ) : (
                        <Badge
                          value={row.result}
                          label={
                            row.result === "pending"
                              ? "pendingDecision"
                              : undefined
                          }
                        />
                      )}
                    </td>
                    {/* shortcut: no offers exist yet; read them here once the
                        offer page is built. */}
                    <td>{t("offerNotSent")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} pages={pages} />
    </Page>
  );
}
