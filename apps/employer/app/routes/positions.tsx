import { env } from "cloudflare:workers";
import {
  data,
  Form,
  Link,
  redirect,
  useLocation,
  useNavigation,
} from "react-router";

import { createDb } from "@employment-star/db";
import { JOB_TYPES } from "@employment-star/db/types";

import { getPoints } from "../lib/applicants.server";
import { APPLICANTS_ENABLED, PUBLISH_COST } from "../lib/constants";
import {
  formatDate,
  formatDay,
  type MessageKey,
  requireLang,
  salaryText,
  translator,
  useLang,
} from "../lib/i18n";
import { paginate } from "../lib/labels";
import { ConfirmButton, Page, PageErrorBoundary, Pager } from "../lib/page";
import { checkPosition, isValid, today } from "../lib/position";
import {
  copyPosition,
  getPosition,
  getPublishQuota,
  listMyPositions,
  movePosition,
  publishPosition,
} from "../lib/positions.server";
import { requireEmployer } from "../lib/session.server";
import type { Route } from "./+types/positions";

const TABS = { live: "open", draft: "draft", trash: "closed" } as const;
type Tab = keyof typeof TABS;
const TAB_NAMES = Object.keys(TABS) as Tab[];
const TONE = { live: "teal", draft: "amber", trash: "grey" };
const DONE = [
  "saved",
  "published",
  "takedown",
  "restore",
  "copy",
  "noQuota",
] as const;

export function meta({ params }: Route.MetaArgs) {
  const t = translator(params.lang === "id" ? "id" : "en");
  return [{ title: `${t("positions")} · Employment Star` }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  requireLang(params.lang);
  const employer = await requireEmployer(request, env);
  const db = createDb(env.DB);
  const query = new URL(request.url).searchParams;
  const [positions, quota, points] = await Promise.all([
    listMyPositions(db, employer.id),
    getPublishQuota(db, employer.id),
    getPoints(db, employer.id),
  ]);
  const filters = {
    tab: TAB_NAMES.find((name) => name === query.get("tab")) ?? "live",
    q: (query.get("q") ?? "").trim().slice(0, 50),
    type: JOB_TYPES.find((type) => type === query.get("type")) ?? "",
    city: query.get("city") ?? "",
  };
  const found = positions.filter(
    (job) =>
      `${job.title}\n${job.city}`
        .toLowerCase()
        .includes(filters.q.toLowerCase()) &&
      (!filters.type || job.jobType === filters.type) &&
      (!filters.city || job.city === filters.city),
  );
  const inTab = (tab: Tab) =>
    found.filter((job) => (job.status ?? "open") === TABS[tab]);
  return data(
    {
      account: { email: employer.email, points },
      quota,
      day: today(),
      done: DONE.find((name) => name === query.get("done")) ?? null,
      filters,
      cities: [...new Set(positions.map((job) => job.city))]
        .filter(Boolean)
        .sort(),
      counts: {
        live: inTab("live").length,
        draft: inTab("draft").length,
        trash: inTab("trash").length,
      },
      ...paginate(inTab(filters.tab), query),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function action({ request, params, url }: Route.ActionArgs) {
  const lang = requireLang(params.lang);
  const employer = await requireEmployer(request, env);
  const db = createDb(env.DB);
  const form = await request.formData();
  const id = String(form.get("id") ?? "");
  const query = new URLSearchParams(url.search);
  const back = (done: (typeof DONE)[number]) => {
    query.set("done", done);
    query.delete("page");
    return redirect(`/${lang}/positions?${query}`);
  };
  const failed = data({ error: "actionFailed" as const }, { status: 409 });

  switch (form.get("intent")) {
    case "publish": {
      const saved = await getPosition(db, employer.id, id);
      if (saved?.status !== "draft") return failed;
      // An unfinished draft opens in the form, which marks what is missing.
      if (!isValid(checkPosition(saved.position, { publish: true })))
        return redirect(`/${lang}/positions/${id}?check=1`);
      const result = await publishPosition(db, employer.id, id);
      return result === "notDraft" ? failed : back(result);
    }
    case "takedown":
      return (await movePosition(db, employer.id, id, "closed"))
        ? back("takedown")
        : failed;
    case "restore":
      return (await movePosition(db, employer.id, id, "draft"))
        ? back("restore")
        : failed;
    case "copy": {
      const t = translator(lang);
      return (await copyPosition(db, employer.id, id, (title) =>
        t("copyOf", { title }),
      ))
        ? back("copy")
        : failed;
    }
    default:
      return failed;
  }
}

export { PageErrorBoundary as ErrorBoundary };

export default function Positions({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const {
    account,
    quota,
    day,
    done,
    filters,
    cities,
    counts,
    rows,
    total,
    page,
    pages,
  } = loaderData;
  const lang = useLang();
  const t = translator(lang);
  const { search } = useLocation();
  const { tab } = filters;
  const filtered = Boolean(filters.q || filters.type || filters.city);
  const tabLink = (name: Tab) => {
    const params = new URLSearchParams(search);
    params.delete("page");
    params.delete("done");
    params.set("tab", name);
    return `?${params}`;
  };

  return (
    <Page account={account}>
      <div className="title-row">
        <header className="title">
          <h1>{t("positions")}</h1>
          <p>{t("positionsIntro")}</p>
        </header>
        <Link className="button primary" to={`/${lang}/positions/new`}>
          {t("createPosition")}
        </Link>
      </div>
      {actionData?.error ? (
        <p className="banner banner-error" role="alert">
          {t(actionData.error)}
        </p>
      ) : done ? (
        <p
          className={`banner ${done === "noQuota" ? "banner-error" : "banner-ok"}`}
          role="status"
        >
          {t(`done_${done}`)}
        </p>
      ) : null}

      <div>
        <nav className="tabs" aria-label={t("positionStatus")}>
          {TAB_NAMES.map((name) => (
            <Link
              key={name}
              to={tabLink(name)}
              aria-current={name === tab ? "true" : undefined}
            >
              {t(`tab_${name}`)} <span>{counts[name]}</span>
            </Link>
          ))}
        </nav>
        <p className="tab-about">{t(`about_${tab}`)}</p>
      </div>

      <section className="card" aria-label={t("filter")}>
        <Form method="get" className="filters" key={search}>
          <input type="hidden" name="tab" value={tab} />
          <label className="field wide">
            <span>{t("searchPosition")}</span>
            <input
              type="search"
              name="q"
              maxLength={50}
              defaultValue={filters.q}
            />
          </label>
          <label className="field">
            <span>{t("city")}</span>
            <select name="city" defaultValue={filters.city}>
              <option value="">{t("allCities")}</option>
              {cities.map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("jobType")}</span>
            <select name="type" defaultValue={filters.type}>
              <option value="">{t("any")}</option>
              {JOB_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(type)}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button type="submit" className="primary">
              {t("search")}
            </button>
            {filtered ? <Link to={`?tab=${tab}`}>{t("clearAll")}</Link> : null}
          </div>
        </Form>
      </section>

      {rows.length === 0 ? (
        <section className="card empty">
          <p>{t(filtered ? "noPositionsMatch" : "noPositions")}</p>
          {tab !== "trash" && !filtered ? (
            <Link className="button primary" to={`/${lang}/positions/new`}>
              {t("createPosition")}
            </Link>
          ) : null}
        </section>
      ) : (
        <ul className="candidates">
          {rows.map((job) => {
            const named = (action: MessageKey) =>
              t("actionOn", { action: t(action), title: job.title });
            const applicants =
              job.applicants === 1
                ? t("applicantsOne")
                : t("applicants", { n: job.applicants });
            const count = (
              <>
                <strong>{applicants}</strong>
                <span>{t("newApplicants", { n: job.newApplicants })}</span>
              </>
            );
            return (
              <li key={job.id} className="card candidate position">
                <div className="candidate-main">
                  <h2>
                    {job.title}{" "}
                    <span className={`tag tag-${TONE[tab]}`}>
                      {t(`tab_${tab}`)}
                    </span>
                  </h2>
                  <p>
                    {job.city || t("noCity")} · {t(job.jobType)}
                  </p>
                  <p className="muted">{salaryText(t, job)}</p>
                  <p className="muted">
                    {t("updatedOn", {
                      date: job.updatedAt
                        ? formatDate(lang, job.updatedAt)
                        : formatDay(lang, job.collectedOn),
                    })}
                    {job.deadline
                      ? ` · ${
                          tab === "live" && job.deadline < day
                            ? t("deadlinePassed")
                            : t("closesOn", {
                                date: formatDay(lang, job.deadline),
                              })
                        }`
                      : null}
                  </p>
                </div>
                {job.applicants === 0 ? null : APPLICANTS_ENABLED ? (
                  <Link
                    className="applicants"
                    to={`/${lang}/resumes?job=${encodeURIComponent(job.id)}`}
                  >
                    {count}
                  </Link>
                ) : (
                  <p className="applicants">{count}</p>
                )}
                <div className="actions end">
                  {tab === "live" ? (
                    <ConfirmButton
                      danger
                      fields={{ intent: "takedown", id: job.id }}
                      label={t("takeDown")}
                      ariaLabel={named("takeDown")}
                      title={t("takeDownTitle")}
                      confirm={t("takeDown")}
                    >
                      <p>{t("takeDownBody", { title: job.title })}</p>
                    </ConfirmButton>
                  ) : null}
                  <RowButton intent="copy" id={job.id} label={named("copy")}>
                    {t("copy")}
                  </RowButton>
                  {tab === "trash" ? (
                    <RowButton
                      intent="restore"
                      id={job.id}
                      label={named("restore")}
                      primary
                    >
                      {t("restore")}
                    </RowButton>
                  ) : (
                    <Link
                      className="button ghost"
                      to={`/${lang}/positions/${job.id}`}
                      aria-label={named("edit")}
                    >
                      {t("edit")}
                    </Link>
                  )}
                  {tab === "draft" ? (
                    <ConfirmButton
                      fields={{ intent: "publish", id: job.id }}
                      label={t(
                        quota < PUBLISH_COST ? "insufficientQuota" : "publish",
                      )}
                      ariaLabel={
                        quota < PUBLISH_COST ? undefined : named("publish")
                      }
                      title={t("publishTitle")}
                      confirm={t("publish")}
                      disabled={quota < PUBLISH_COST}
                    >
                      <p>{t("publishBody", { title: job.title })}</p>
                      <dl className="price">
                        <div>
                          <dt>{t("cost")}</dt>
                          <dd>{PUBLISH_COST}</dd>
                        </div>
                        <div>
                          <dt>{t("publishQuota")}</dt>
                          <dd>{quota}</dd>
                        </div>
                      </dl>
                    </ConfirmButton>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="total">
        {total === 1 ? t("positionCountOne") : t("positionCount", { n: total })}
      </p>
      <Pager page={page} pages={pages} />
    </Page>
  );
}

function RowButton({
  intent,
  id,
  label,
  primary = false,
  children,
}: {
  intent: string;
  id: string;
  label: string;
  primary?: boolean;
  children: string;
}) {
  const busy = useNavigation().state !== "idle";
  return (
    <Form method="post">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        name="intent"
        value={intent}
        className={primary ? "primary" : "ghost"}
        aria-label={label}
        disabled={busy}
      >
        {children}
      </button>
    </Form>
  );
}
