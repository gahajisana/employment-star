import { env } from "cloudflare:workers";
import type { ReactNode } from "react";
import { data, Link } from "react-router";

import { createDb } from "@employment-star/db";
import type { ExperienceEntry } from "@employment-star/db/resume";

import {
  getApplicant,
  getPoints,
  rejectApplicant,
  unlockContact,
} from "../lib/applicants.server";
import {
  experienceText,
  formatDate,
  requireLang,
  translator,
  useLang,
  type MessageKey,
} from "../lib/i18n";
import { REASON_MAX, UNLOCK_COST } from "../lib/labels";
import {
  Badge,
  ConfirmButton,
  Initials,
  Page,
  PageErrorBoundary,
  RejectButton,
} from "../lib/page";
import { requireApplicantAccess } from "../lib/session.server";
import type { Route } from "./+types/resume";

export function meta({ params }: Route.MetaArgs) {
  const t = translator(params.lang === "id" ? "id" : "en");
  return [{ title: `${t("viewCv")} · Employment Star` }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  requireLang(params.lang);
  const employer = await requireApplicantAccess(request, env);
  const db = createDb(env.DB);
  const [applicant, points] = await Promise.all([
    getApplicant(db, employer.id, params.applicationId),
    getPoints(db, employer.id),
  ]);
  if (!applicant) throw data(null, { status: 404 });
  return data(
    { account: { email: employer.email, points }, applicant },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function action({ request, params }: Route.ActionArgs) {
  requireLang(params.lang);
  const employer = await requireApplicantAccess(request, env);
  const db = createDb(env.DB);
  const form = await request.formData();
  const fail = (error: MessageKey, status: number) =>
    data({ error }, { status });

  if (form.get("intent") === "unlock") {
    const result = await unlockContact(db, employer.id, params.applicationId);
    if (result === "not_found") throw data(null, { status: 404 });
    return result === "unlocked" ? data({}) : fail("actionFailed", 409);
  }
  if (form.get("intent") === "reject") {
    // Browsers send line breaks as CRLF but count them as one character.
    const reason = String(form.get("reason") ?? "")
      .replace(/\r\n/g, "\n")
      .trim();
    if (reason.length > REASON_MAX) return fail("actionFailed", 400);
    return (await rejectApplicant(
      db,
      employer.id,
      params.applicationId,
      reason,
    ))
      ? data({})
      : fail("actionFailed", 409);
  }
  return fail("actionFailed", 400);
}

export { PageErrorBoundary as ErrorBoundary };

export default function Resume({ loaderData }: Route.ComponentProps) {
  const { account, applicant } = loaderData;
  const { sections, contact, status } = applicant;
  const lang = useLang();
  const t = translator(lang);
  const name = applicant.name ?? t("unnamed");
  const place = [applicant.city, applicant.province].filter(Boolean).join(", ");
  const period = (start: string, end: string | null) =>
    `${start} – ${end ?? t("now")}`;
  const experience = (entries: ExperienceEntry[]) =>
    entries.map((e, i) => (
      <Entry
        key={i}
        title={`${e.position}, ${e.company}`}
        when={period(e.start, e.end)}
        text={e.description}
      />
    ));

  return (
    <Page account={account}>
      <Link to={`/${lang}/resumes`} className="back">
        {t("backToCvs")}
      </Link>
      <div className="cv">
        <article className="card">
          <header className="cv-head">
            <Initials name={name} />
            <div className="title">
              <h1>{name}</h1>
              {place ? <p>{place}</p> : null}
              <p>
                {t("appliedFor", {
                  job: applicant.job.title,
                  date: formatDate(lang, applicant.appliedAt),
                })}
              </p>
            </div>
            <span className="tag tag-teal">
              {t("completeness", { n: applicant.completeness })}
            </span>
          </header>

          {applicant.message ? (
            <Section title={t("messageFromCandidate")}>
              <p>{applicant.message}</p>
            </Section>
          ) : null}
          <Section title={t("basicInformation")}>
            <dl className="facts">
              <div>
                <dt>{t("currentCity")}</dt>
                <dd>{place || t("noneProvided")}</dd>
              </div>
              <div>
                <dt>{t("experience")}</dt>
                <dd>{experienceText(t, applicant.years)}</dd>
              </div>
            </dl>
          </Section>
          <Section title={t("education")}>
            {sections.education.entries.map((e, i) => (
              <Entry
                key={i}
                title={`${t(e.degree)} ${e.major}`}
                when={period(e.start, e.end)}
                text={[e.institution, e.gpa !== null && t("gpa", { n: e.gpa })]
                  .filter(Boolean)
                  .join(", ")}
              />
            ))}
          </Section>
          <Section title={t("workHistory")}>
            {experience(sections.workHistory.entries)}
          </Section>
          <Section title={t("projectExperience")}>
            {sections.projectExperience.entries.map((e, i) => (
              <Entry
                key={i}
                title={`${e.role}, ${e.name}`}
                when={period(e.start, e.end)}
                text={[e.description, e.link].filter(Boolean).join("\n")}
              />
            ))}
          </Section>
          <Section title={t("internshipExperience")}>
            {experience(sections.internshipExperience.entries)}
          </Section>
          <Section title={t("skills")}>
            {sections.professionalSkills.entries.length > 0 ? (
              <div className="skills">
                {sections.professionalSkills.entries.map((s) => (
                  <span key={s.name}>
                    <strong>{s.name}</strong> {t(s.level)}
                  </span>
                ))}
              </div>
            ) : null}
          </Section>
          <Section title={t("languageProficiency")}>
            {sections.languageProficiency.entries.length > 0 ? (
              <p>
                {sections.languageProficiency.entries
                  .map((l) => `${l.language} (${t(l.level)})`)
                  .join(", ")}
              </p>
            ) : null}
          </Section>
          <Section title={t("certificates")}>
            {sections.certificates.entries.map((c, i) => (
              <Entry
                key={i}
                title={c.name}
                when={c.issueDate}
                text={[
                  c.issuer,
                  c.expiryDate && t("validUntil", { date: c.expiryDate }),
                ]
                  .filter(Boolean)
                  .join(", ")}
              />
            ))}
          </Section>
          <Section title={t("selfEvaluation")}>
            {sections.selfEvaluation ? (
              <p>{sections.selfEvaluation.text}</p>
            ) : null}
          </Section>
          <Section title={t("honoursAndAwards")}>
            {sections.honoursAndAwards.entries.map((h, i) => (
              <Entry key={i} title={h.title} when={h.date} text={h.issuer} />
            ))}
          </Section>
          <Section title={t("careerPlan")}>
            {sections.careerPlan ? (
              <Entry
                title={sections.careerPlan.targetRole}
                text={sections.careerPlan.text}
              />
            ) : null}
          </Section>
        </article>

        <aside>
          <section className="card">
            <h2>{t(contact.unlocked ? "contactUnlocked" : "contactLocked")}</h2>
            <dl className="facts">
              <div>
                <dt>{t("phone")}</dt>
                <dd>{contact.phone ?? t("noneProvided")}</dd>
              </div>
              <div>
                <dt>{t("email")}</dt>
                <dd>{contact.email ?? t("noneProvided")}</dd>
              </div>
              {contact.linkedinUrl ? (
                <div>
                  <dt>LinkedIn</dt>
                  <dd>
                    <a
                      href={contact.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {contact.linkedinUrl}
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
            {contact.unlocked ? (
              <p className="done" role="status">
                {t("unlockedForTeam")}
              </p>
            ) : account.points < UNLOCK_COST ? (
              <p className="muted">
                {t("notEnoughPoints", { n: UNLOCK_COST })}
              </p>
            ) : (
              <div className="column">
                <ConfirmButton
                  id={applicant.id}
                  intent="unlock"
                  label={t("unlockContact", { n: UNLOCK_COST })}
                  title={t("confirmUnlock")}
                  confirm={t("unlock")}
                >
                  <p>{t("unlockBody", { name })}</p>
                  <dl className="price">
                    <div>
                      <dt>{t("pointsCost")}</dt>
                      <dd>{t("points", { n: UNLOCK_COST })}</dd>
                    </div>
                    <div>
                      <dt>{t("currentBalance")}</dt>
                      <dd>{t("points", { n: account.points })}</dd>
                    </div>
                  </dl>
                </ConfirmButton>
              </div>
            )}
          </section>
          <section className="card">
            <h2>{t("applicationStatus")}</h2>
            <Badge value={status} />
            {status === "not_suitable" ? (
              <p className="note" role="status">
                {t("candidateNotified")}
              </p>
            ) : (
              <div className="column">
                {applicant.canInvite ? (
                  <Link
                    className="button primary"
                    to={`/${lang}/interviews/invite/${applicant.id}`}
                  >
                    {t(
                      status === "interview_invited"
                        ? "sendNewSchedule"
                        : "inviteToInterview",
                    )}
                  </Link>
                ) : (
                  <p className="note">{t("positionClosed")}</p>
                )}
                <RejectButton id={applicant.id} name={name} />
              </div>
            )}
          </section>
        </aside>
      </div>
    </Page>
  );
}

/** Empty sections say so instead of disappearing. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const t = translator(useLang());
  const empty =
    children === null || (Array.isArray(children) && children.length === 0);
  return (
    <section className="cv-section">
      <h2>{title}</h2>
      {empty ? <p className="muted">{t("noneProvided")}</p> : children}
    </section>
  );
}

function Entry({
  title,
  when,
  text,
}: {
  title: string;
  when?: string;
  text: string;
}) {
  return (
    <div className="entry">
      <div>
        <strong>{title}</strong>
        {when ? <span className="muted">{when}</span> : null}
      </div>
      {text ? <p>{text}</p> : null}
    </div>
  );
}
