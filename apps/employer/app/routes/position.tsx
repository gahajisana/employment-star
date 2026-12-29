import { env } from "cloudflare:workers";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  data,
  Form,
  Link,
  redirect,
  useBeforeUnload,
  useBlocker,
  useNavigation,
} from "react-router";

import { createDb } from "@employment-star/db";
import { descriptionText } from "@employment-star/db/description";
import { REGIONS } from "@employment-star/db/regions";
import { SKILLS } from "@employment-star/db/skills";
import {
  JOB_TYPES,
  SALARY_PERIODS,
  WORK_TYPES,
} from "@employment-star/db/types";

import { getPoints } from "../lib/applicants.server";
import { PUBLISH_COST } from "../lib/constants";
import { RichTextEditor } from "../lib/editor";
import { requireLang, translator, useLang, type MessageKey } from "../lib/i18n";
import { Page, PageErrorBoundary } from "../lib/page";
import {
  checkPosition,
  COMPANY_MAX,
  DESCRIPTION_MAX,
  EDUCATION_OPTIONS,
  EMPTY_POSITION,
  EXPERIENCE,
  isValid,
  POSITION_SKILLS_MAX,
  readPosition,
  SKILL_MAX,
  TITLE_MAX,
  today,
  WORK_ADDRESS_MAX,
  type ExperienceKey,
  type Position,
  type PositionErrors,
} from "../lib/position";
import {
  createDraft,
  getMyCompanyId,
  getPosition,
  getPublishQuota,
  publishPosition,
  updatePosition,
} from "../lib/positions.server";
import { requireEmployer } from "../lib/session.server";
import type { Route } from "./+types/position";

const NEW = "new";

export function meta({ params }: Route.MetaArgs) {
  const t = translator(params.lang === "id" ? "id" : "en");
  const title = t(
    params.positionId === NEW ? "createPosition" : "editPosition",
  );
  return [{ title: `${title} · Employment Star` }];
}

/** A new position, or one of the employer's that can be edited; else a 404. */
async function load(request: Request, positionId: string) {
  const employer = await requireEmployer(request, env);
  const db = createDb(env.DB);
  if (positionId === NEW) {
    const needsCompany = (await getMyCompanyId(db, employer.id)) === null;
    return {
      employer,
      db,
      needsCompany,
      status: "draft" as const,
      position: EMPTY_POSITION,
    };
  }
  const saved = await getPosition(db, employer.id, positionId);
  if (!saved || saved.status === "closed") throw data(null, { status: 404 });
  return {
    employer,
    db,
    needsCompany: false,
    status: saved.status,
    position: saved.position,
  };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  requireLang(params.lang);
  const { employer, db, needsCompany, status, position } = await load(
    request,
    params.positionId,
  );
  const [quota, points] = await Promise.all([
    getPublishQuota(db, employer.id),
    getPoints(db, employer.id),
  ]);
  const check = new URL(request.url).searchParams.has("check");
  return data(
    {
      account: { email: employer.email, points },
      needsCompany,
      live: status === "open",
      position,
      quota,
      day: today(),
      errors: check ? checkPosition(position, { publish: true }) : {},
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function action({ request, params }: Route.ActionArgs) {
  const lang = requireLang(params.lang);
  const { employer, db, needsCompany, status } = await load(
    request,
    params.positionId,
  );
  const form = await request.formData();
  const position = readPosition(form);
  const publish = status === "draft" && form.get("intent") === "publish";
  const errors = checkPosition(position, {
    publish: publish || status === "open",
    needsCompany,
  });
  if (!isValid(errors))
    return data({ errors, error: "fixFields" as const }, { status: 400 });

  let id = params.positionId;
  if (id === NEW) id = await createDraft(db, employer.id, position);
  else if (!(await updatePosition(db, employer.id, id, status, position)))
    return data({ errors, error: "actionFailed" as const }, { status: 409 });

  const done = publish ? await publishPosition(db, employer.id, id) : "saved";
  const tab = done === "published" || status === "open" ? "live" : "draft";
  return redirect(`/${lang}/positions?tab=${tab}&done=${done}`);
}

export { PageErrorBoundary as ErrorBoundary };

export default function PositionPage({
  loaderData,
  actionData,
  params,
}: Route.ComponentProps) {
  return (
    <PositionForm
      key={params.positionId}
      {...loaderData}
      isNew={params.positionId === NEW}
      result={actionData}
    />
  );
}

const digits = (amount: number | null) =>
  amount === null ? "" : new Intl.NumberFormat("id-ID").format(amount);

/** The path after the language, so switching language keeps the form open. */
const page = (pathname: string) => pathname.replace(/^\/[^/]*/, "");

function PositionForm({
  account,
  needsCompany,
  live,
  position,
  quota,
  day,
  errors: loadedErrors,
  isNew,
  result,
}: Route.ComponentProps["loaderData"] & {
  isNew: boolean;
  result: Route.ComponentProps["actionData"];
}) {
  const lang = useLang();
  const t = translator(lang);
  const form = useRef<HTMLFormElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useNavigation().state !== "idle";

  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState("");
  const [checked, setChecked] = useState<PositionErrors | null>(null);
  const [workType, setWorkType] = useState(position.workType);
  const [province, setProvince] = useState(position.province);
  const [city, setCity] = useState(position.city);
  const [negotiable, setNegotiable] = useState(position.negotiable);
  const [skills, setSkills] = useState(position.skills);
  const [description, setDescription] = useState(position.description);

  const errors = checked ?? result?.errors ?? loadedErrors;
  const message: MessageKey | null = checked
    ? isValid(checked)
      ? null
      : "fixFields"
    : (result?.error ?? (isValid(loadedErrors) ? null : "fixFields"));

  useEffect(() => {
    if (!isValid(errors))
      form.current
        ?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid]")
        ?.scrollIntoView({ block: "center" });
  }, [errors]);

  useBeforeUnload((event) => {
    if (dirty) event.preventDefault();
  });
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && page(currentLocation.pathname) !== page(nextLocation.pathname),
  );
  const question = t("leaveUnsaved");
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm(question)) blocker.proceed();
    else blocker.reset();
  }, [blocker, question]);

  function askToPublish() {
    if (!form.current) return;
    const now = readPosition(new FormData(form.current));
    const found = checkPosition(now, { publish: true, needsCompany, day });
    setTitle(now.title);
    setChecked(found);
    if (isValid(found)) dialog.current?.showModal();
  }

  function addSkill(input: HTMLInputElement) {
    const skill = input.value.trim().replace(/\s+/g, " ");
    if (skill.length < 2 || skills.length >= POSITION_SKILLS_MAX) return;
    if (!skills.some((has) => has.toLowerCase() === skill.toLowerCase()))
      setSkills([...skills, skill]);
    input.value = "";
    setDirty(true);
  }

  /** Marks an input wrong and ties it to its message. */
  const invalid = (name: keyof Position) =>
    errors[name]
      ? { "aria-invalid": true, "aria-describedby": `error-${name}` }
      : {};
  const problem = (name: keyof Position) =>
    errors[name] ? (
      <small className="error" id={`error-${name}`}>
        {t(errors[name])}
      </small>
    ) : null;

  return (
    <Page account={account}>
      <Link to={`/${lang}/positions`} className="back">
        {t("backToPositions")}
      </Link>
      <div className="narrow">
        <header className="title">
          <h1>{t(isNew ? "createPosition" : "editPosition")}</h1>
          <p>{t(live ? "livePositionIntro" : "positionFormIntro")}</p>
        </header>
        <Form
          ref={form}
          id="position"
          method="post"
          noValidate
          className="card form"
          onChange={() => setDirty(true)}
          onSubmit={() => {
            setChecked(null);
            dialog.current?.close();
          }}
        >
          <Section title={t("aboutPosition")}>
            {needsCompany ? (
              <label className="field">
                <span>{t("companyName")}</span>
                <input
                  name="companyName"
                  maxLength={COMPANY_MAX}
                  autoComplete="organization"
                  {...invalid("companyName")}
                />
                {problem("companyName") ?? (
                  <small>{t("companyNameHint")}</small>
                )}
              </label>
            ) : null}
            <label className="field">
              <span>{t("positionTitle")}</span>
              <input
                name="title"
                maxLength={TITLE_MAX}
                defaultValue={position.title}
                {...invalid("title")}
              />
              {problem("title")}
            </label>
            <div className="row">
              <label className="field">
                <span>{t("jobType")}</span>
                <select name="jobType" defaultValue={position.jobType}>
                  {JOB_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(type)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{t("workMode")}</span>
                <select
                  name="workType"
                  value={workType}
                  onChange={(e) =>
                    setWorkType(e.target.value as Position["workType"])
                  }
                >
                  {/* Off-site is not offered any more; older positions keep it. */}
                  {WORK_TYPES.filter(
                    (type) =>
                      type !== "offSite" || position.workType === "offSite",
                  ).map((type) => (
                    <option key={type} value={type}>
                      {t(type === "onSite" ? "office" : type)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </Section>

          <Section title={t("location")}>
            <div className="row">
              <label className="field">
                <span>{t("province")}</span>
                <select
                  name="province"
                  value={province}
                  onChange={(e) => {
                    setProvince(e.target.value);
                    setCity("");
                  }}
                  {...invalid("city")}
                >
                  <option value="">{t("chooseProvince")}</option>
                  {Object.keys(REGIONS).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{t("city")}</span>
                <select
                  name="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={!province}
                  {...invalid("city")}
                >
                  <option value="">
                    {t(province ? "chooseCity" : "chooseProvinceFirst")}
                  </option>
                  {(REGIONS[province] ?? []).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
            </div>
            {problem("city")}
            <label className="field" hidden={workType === "remote"}>
              <span>{t("workAddress")}</span>
              <input
                name="workAddress"
                maxLength={WORK_ADDRESS_MAX}
                defaultValue={position.workAddress}
                disabled={workType === "remote"}
                {...invalid("workAddress")}
              />
              {problem("workAddress")}
            </label>
          </Section>

          <Section title={t("salary")}>
            <label className="check">
              <input
                type="checkbox"
                name="negotiable"
                checked={negotiable}
                onChange={(e) => setNegotiable(e.target.checked)}
              />
              {t("salaryNegotiable")}
            </label>
            {/* Stays mounted, so unticking brings the amounts back. */}
            <div className="row" hidden={negotiable}>
              {(["salaryMin", "salaryMax"] as const).map((name) => (
                <label className="field" key={name}>
                  <span>{t(name)}</span>
                  <input
                    name={name}
                    inputMode="numeric"
                    maxLength={20}
                    defaultValue={digits(position[name])}
                    onBlur={(e) => {
                      e.target.value = digits(
                        Number(e.target.value.replace(/\D/g, "")) || null,
                      );
                    }}
                    {...invalid("salaryMin")}
                  />
                </label>
              ))}
              <label className="field">
                <span>{t("salaryPeriod")}</span>
                <select
                  name="salaryPeriod"
                  defaultValue={position.salaryPeriod}
                >
                  {SALARY_PERIODS.map((period) => (
                    <option key={period} value={period}>
                      {t(period)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {negotiable ? null : problem("salaryMin")}
          </Section>

          <Section title={t("lookingFor")}>
            <div className="row">
              <label className="field">
                <span>{t("educationRequired")}</span>
                <select name="education" defaultValue={position.education}>
                  <option value="">{t("notRequired")}</option>
                  {EDUCATION_OPTIONS.map((level) => (
                    <option key={level} value={level}>
                      {t(level)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{t("experience")}</span>
                <select name="experience" defaultValue={position.experience}>
                  {(Object.keys(EXPERIENCE) as ExperienceKey[]).map((key) => (
                    <option key={key} value={key}>
                      {t(`exp_${key}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="field">
              <label htmlFor="skill">{t("requiredSkills")}</label>
              {skills.length > 0 ? (
                <div className="skill-chips">
                  {skills.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      className="chip"
                      aria-label={t("removeSkill", { name: skill })}
                      onClick={() => {
                        setSkills(skills.filter((other) => other !== skill));
                        setDirty(true);
                      }}
                    >
                      {skill} <span aria-hidden="true">×</span>
                      <input type="hidden" name="skill" value={skill} />
                    </button>
                  ))}
                </div>
              ) : null}
              <input
                id="skill"
                name="skill"
                list="known-skills"
                maxLength={SKILL_MAX}
                disabled={skills.length >= POSITION_SKILLS_MAX}
                placeholder={t("requiredSkillsHint")}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  addSkill(e.currentTarget);
                }}
                {...invalid("skills")}
              />
              <datalist id="known-skills">
                {SKILLS.map(({ name }) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              {problem("skills")}
            </div>
          </Section>

          <Section title={t("jobDescription")}>
            <div className="field">
              <span>{t("jobDescriptionLabel")}</span>
              <input type="hidden" name="description" value={description} />
              <RichTextEditor
                value={description}
                label={t("jobDescriptionLabel")}
                invalid={Boolean(errors.description)}
                onChange={(html) => {
                  setDescription(html);
                  setDirty(true);
                }}
              />
              {problem("description")}
              <div className="editor-foot">
                <small>{t("imageHint")}</small>
                <small>
                  {digits(descriptionText(description).length)}/
                  {digits(DESCRIPTION_MAX)}
                </small>
              </div>
            </div>
            <label className="field short">
              <span>{t("deadline")}</span>
              <input
                type="date"
                name="deadline"
                min={day}
                defaultValue={position.deadline}
                {...invalid("deadline")}
              />
              {problem("deadline")}
            </label>
          </Section>

          {message ? (
            <p className="banner banner-error" role="alert">
              {t(message)}
            </p>
          ) : null}
          <div className="actions end form-foot">
            {live ? (
              <button
                type="submit"
                name="intent"
                value="save"
                className="primary"
                disabled={submitting}
              >
                {t("saveChanges")}
              </button>
            ) : (
              <>
                <span className="quota">{t("quotaLeft", { n: quota })}</span>
                <button
                  type="submit"
                  name="intent"
                  value="save"
                  className="ghost"
                  disabled={submitting}
                >
                  {t("saveDraft")}
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={submitting || quota < PUBLISH_COST}
                  onClick={askToPublish}
                >
                  {t(
                    quota < PUBLISH_COST
                      ? "insufficientQuota"
                      : "publishPosition",
                  )}
                </button>
              </>
            )}
          </div>
        </Form>
      </div>
      <dialog ref={dialog} aria-label={t("publishTitle")}>
        <h2>{t("publishTitle")}</h2>
        <p>{t("publishBody", { title })}</p>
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
        <div className="actions end">
          <button
            type="button"
            className="ghost"
            onClick={() => dialog.current?.close()}
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            form="position"
            name="intent"
            value="publish"
            className="primary"
            disabled={submitting}
          >
            {t("publish")}
          </button>
        </div>
      </dialog>
    </Page>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="form-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
