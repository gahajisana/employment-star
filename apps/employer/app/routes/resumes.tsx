import { env } from "cloudflare:workers";
import { useEffect, useRef, type ChangeEvent } from "react";
import {
  data,
  Form,
  Link,
  useLocation,
  useNavigation,
  useSubmit,
} from "react-router";

import { createDb } from "@employment-star/db";
import { REGIONS } from "@employment-star/db/regions";
import {
  APPLICATION_STATUSES,
  type EducationLevel,
} from "@employment-star/db/types";

import {
  getPoints,
  listApplicants,
  parseApplicantFilters,
} from "../lib/applicants.server";
import {
  experienceText,
  formatDate,
  requireLang,
  translator,
  useLang,
} from "../lib/i18n";
import { EDUCATION_FILTERS, paginate, SKILLS_MAX } from "../lib/labels";
import {
  Badge,
  Initials,
  Page,
  PageErrorBoundary,
  Pager,
  RejectButton,
} from "../lib/page";
import { listMyPositions } from "../lib/positions.server";
import { requireApplicantAccess } from "../lib/session.server";
import type { Route } from "./+types/resumes";

export function meta({ params }: Route.MetaArgs) {
  const t = translator(params.lang === "id" ? "id" : "en");
  return [{ title: `${t("applicantCvs")} · Employment Star` }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  requireLang(params.lang);
  const employer = await requireApplicantAccess(request, env);
  const db = createDb(env.DB);
  const query = new URL(request.url).searchParams;
  const filters = parseApplicantFilters(query);
  const [positions, applicants, points] = await Promise.all([
    listMyPositions(db, employer.id),
    listApplicants(db, employer.id, filters),
    getPoints(db, employer.id),
  ]);
  return data(
    {
      account: { email: employer.email, points },
      positions: positions
        .filter((job) => job.applicants > 0)
        .map(({ id, title }) => ({ id, title })),
      filters,
      ...paginate(applicants, query),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export { PageErrorBoundary as ErrorBoundary };

export default function Resumes({ loaderData }: Route.ComponentProps) {
  const { account, positions, filters, rows, total, page, pages } = loaderData;
  const lang = useLang();
  const t = translator(lang);
  const submit = useSubmit();
  const { pathname, search } = useLocation();
  const next = useNavigation().location;
  const skillInput = useRef<HTMLInputElement>(null);
  const skillKey = filters.skills.join();
  useEffect(() => {
    if (skillInput.current) skillInput.current.value = "";
  }, [skillKey]);

  // Shows the new choice while its results are still loading.
  const pending =
    next?.pathname === pathname ? new URLSearchParams(next.search) : null;
  const select = (
    name: "job" | "province" | "city" | "education" | "status",
  ) => ({
    name,
    value: pending ? (pending.get(name) ?? "") : filters[name],
    onChange: (e: ChangeEvent<HTMLSelectElement>) =>
      void submit(e.currentTarget.form),
  });

  const without = (name: string, value: string) => {
    const params = new URLSearchParams(search);
    params.delete(name, value);
    params.delete("page");
    return `?${params}`;
  };
  const chips = [
    {
      name: "job",
      value: filters.job,
      label: positions.find((p) => p.id === filters.job)?.title ?? filters.job,
    },
    { name: "province", value: filters.province, label: filters.province },
    { name: "city", value: filters.city, label: filters.city },
    {
      name: "education",
      value: filters.education,
      label: filters.education && t(filters.education as EducationLevel),
    },
    {
      name: "status",
      value: filters.status,
      label:
        filters.status &&
        t(filters.status as (typeof APPLICATION_STATUSES)[number]),
    },
    ...filters.skills.map((value) => ({ name: "skill", value, label: value })),
  ].filter((chip) => chip.value);

  return (
    <Page account={account}>
      <header className="title">
        <h1>{t("applicantCvs")}</h1>
        <p>{t("applicantCvsIntro")}</p>
      </header>

      <section className="card" aria-label={t("filter")}>
        <Form method="get" className="filters">
          <label className="field">
            <span>{t("position")}</span>
            <select {...select("job")}>
              <option value="">{t("allPositions")}</option>
              {positions.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("province")}</span>
            <select {...select("province")}>
              <option value="">{t("allProvinces")}</option>
              {Object.keys(REGIONS).map((province) => (
                <option key={province}>{province}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("city")}</span>
            <select {...select("city")} disabled={!filters.province}>
              <option value="">
                {t(filters.province ? "allCities" : "chooseProvinceFirst")}
              </option>
              {(REGIONS[filters.province] ?? []).map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("minimumEducation")}</span>
            <select {...select("education")}>
              <option value="">{t("any")}</option>
              {EDUCATION_FILTERS.map((level) => (
                <option key={level} value={level}>
                  {t(level)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("status")}</span>
            <select {...select("status")}>
              <option value="">{t("any")}</option>
              {APPLICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(status)}
                </option>
              ))}
            </select>
          </label>
          <label className="field wide">
            <span>{t("skills")}</span>
            <input
              ref={skillInput}
              name="skill"
              minLength={2}
              maxLength={40}
              disabled={filters.skills.length >= SKILLS_MAX}
              placeholder={t("skillsHint")}
            />
          </label>
          {filters.skills.map((skill) => (
            <input key={skill} type="hidden" name="skill" value={skill} />
          ))}
        </Form>
        {chips.length > 0 ? (
          <div className="chips">
            {chips.map((chip) => (
              <Link
                key={`${chip.name}-${chip.value}`}
                className="chip"
                to={without(chip.name, chip.value)}
                aria-label={t("removeFilter", { name: chip.label })}
              >
                {chip.label} <span aria-hidden="true">×</span>
              </Link>
            ))}
            <Link to={pathname}>{t("clearAll")}</Link>
          </div>
        ) : null}
      </section>

      <h2 className="count" role="status">
        {total === 1
          ? t("candidateCountOne")
          : t("candidateCount", { n: total })}
      </h2>
      {rows.length === 0 ? (
        <section className="card empty">
          <p>{t("noCandidates")}</p>
          {chips.length > 0 ? (
            <Link to={pathname} className="button ghost">
              {t("clearAll")}
            </Link>
          ) : null}
        </section>
      ) : (
        <ul className="candidates">
          {rows.map((row) => {
            const name = row.name ?? t("unnamed");
            return (
              <li key={row.id} className="card candidate">
                <Initials name={name} />
                <div className="candidate-main">
                  <h3>
                    {name} <Badge value={row.status} />
                  </h3>
                  <p>
                    {t("appliedFor", {
                      job: row.jobTitle,
                      date: formatDate(lang, row.appliedAt),
                    })}
                  </p>
                  <p className="muted">
                    {[
                      row.education &&
                        `${t(row.education.degree)} ${row.education.major}`,
                      experienceText(t, row.years),
                      row.city,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <div className="skills">
                    {row.skills.map((skill) => (
                      <span key={skill}>{skill}</span>
                    ))}
                  </div>
                </div>
                <div className="candidate-side">
                  <p className="muted">
                    {t("completeness", { n: row.completeness })} ·{" "}
                    {t(row.unlocked ? "contactUnlocked" : "contactLocked")}
                  </p>
                  <div className="actions end">
                    {row.status === "delivered" || row.status === "pending" ? (
                      <>
                        <RejectButton id={row.id} name={name} />
                        {row.canInvite ? (
                          <Link
                            className="button ghost"
                            to={`/${lang}/interviews/invite/${row.id}`}
                            aria-label={t("inviteName", { name })}
                          >
                            {t("inviteToInterview")}
                          </Link>
                        ) : null}
                      </>
                    ) : null}
                    <Link
                      className="button primary"
                      to={`/${lang}/resumes/${row.id}`}
                      aria-label={t("viewCvOf", { name })}
                    >
                      {t("viewCv")}
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pages={pages} />
    </Page>
  );
}
