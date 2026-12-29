import { env } from "cloudflare:workers";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";

import { createDb } from "@employment-star/db";
import {
  INTERVIEW_FORMATS,
  TIME_ZONES,
  type InterviewFormat,
} from "@employment-star/db/types";

import {
  getApplicant,
  getPoints,
  inviteToInterview,
} from "../lib/applicants.server";
import { requireLang, translator, useLang, type MessageKey } from "../lib/i18n";
import {
  ADDRESS_MAX,
  CONTACT_MAX,
  LINK_MAX,
  MESSAGE_MAX,
  parseInterview,
  wallClock,
} from "../lib/interview";
import { Badge, Initials, Page, PageErrorBoundary } from "../lib/page";
import { requireApplicantAccess } from "../lib/session.server";
import type { Route } from "./+types/invite";

export function meta({ params }: Route.MetaArgs) {
  const t = translator(params.lang === "id" ? "id" : "en");
  return [{ title: `${t("inviteToInterview")} · Employment Star` }];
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
    {
      account: { email: employer.email, points },
      applicant: {
        id: applicant.id,
        name: applicant.name,
        status: applicant.status,
        canInvite: applicant.canInvite,
        job: applicant.job,
      },
      today: wallClock(new Date(), "WIB").toISOString().slice(0, 10),
      requestId: crypto.randomUUID(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function action({ request, params }: Route.ActionArgs) {
  const lang = requireLang(params.lang);
  const employer = await requireApplicantAccess(request, env);
  const fail = (error: MessageKey, status: number) =>
    data({ error }, { status });
  const form = await request.formData();
  const interview = parseInterview(form);
  if (!interview.ok) return fail(interview.error, 400);
  const requestId = String(form.get("requestId") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(requestId)) return fail("actionFailed", 400);
  const sent = await inviteToInterview(
    createDb(env.DB),
    employer.id,
    params.applicationId,
    interview.value,
    requestId,
  );
  return sent
    ? redirect(`/${lang}/interviews?sent=1`)
    : fail("cannotInvite", 409);
}

export { PageErrorBoundary as ErrorBoundary };

export default function Invite({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { account, applicant, today, requestId } = loaderData;
  const lang = useLang();
  const t = translator(lang);
  const [format, setFormat] = useState<InterviewFormat>("online");
  const [length, setLength] = useState(0);
  const submitting = useNavigation().state !== "idle";
  const name = applicant.name ?? t("unnamed");
  const cv = `/${lang}/resumes/${applicant.id}`;

  return (
    <Page account={account}>
      <Link to={cv} className="back">
        {t("backToCv")}
      </Link>
      <div className="narrow">
        <header className="title">
          <h1>{t("inviteToInterview")}</h1>
          <p>{t("inviteIntro")}</p>
        </header>
        <section className="person" aria-label={t("candidate")}>
          <Initials name={name} />
          <div>
            <strong>{name}</strong>
            <p>{applicant.job.title}</p>
          </div>
          <Badge value={applicant.status} />
        </section>
        {applicant.canInvite ? (
          <Form method="post" className="card stack">
            <input type="hidden" name="requestId" value={requestId} />
            <div className="row">
              <label className="field">
                <span>{t("interviewDate")}</span>
                <input type="date" name="date" min={today} required />
              </label>
              <label className="field">
                <span>{t("interviewTime")}</span>
                <input
                  type="time"
                  name="time"
                  required
                  aria-describedby="notice"
                />
              </label>
              <label className="field">
                <span>{t("timeZone")}</span>
                <select name="zone">
                  {Object.entries(TIME_ZONES).map(([zone, offset]) => (
                    <option key={zone} value={zone}>
                      {zone} (GMT+{offset})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="muted" id="notice">
              {t("noticeHint")}
            </p>
            <fieldset className="choice">
              <legend>{t("interviewFormat")}</legend>
              {INTERVIEW_FORMATS.map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="format"
                    value={value}
                    checked={format === value}
                    onChange={() => setFormat(value)}
                  />
                  {t(value)}
                </label>
              ))}
            </fieldset>
            {/* Both stay mounted, so switching back keeps what was typed. */}
            <label className="field" hidden={format !== "online"}>
              <span>{t("meetingLink")}</span>
              <input
                type="url"
                name="link"
                maxLength={LINK_MAX}
                placeholder="https://"
                required={format === "online"}
                disabled={format !== "online"}
              />
            </label>
            <label className="field" hidden={format !== "onSite"}>
              <span>{t("interviewLocation")}</span>
              <textarea
                name="address"
                rows={2}
                maxLength={ADDRESS_MAX}
                defaultValue={applicant.job.address?.slice(0, ADDRESS_MAX)}
                required={format === "onSite"}
                disabled={format !== "onSite"}
              />
              <small>{t("locationHint")}</small>
            </label>
            <label className="field">
              <span>{t("contactPerson")}</span>
              <input
                name="contact"
                maxLength={CONTACT_MAX}
                placeholder={t("contactHint")}
              />
            </label>
            <label className="field">
              <span>{t("messageToCandidate")}</span>
              <textarea
                name="message"
                rows={4}
                maxLength={MESSAGE_MAX}
                placeholder={t("messageHint")}
                onChange={(e) => setLength(e.target.value.length)}
              />
              <small className="counter">
                {length}/{MESSAGE_MAX}
              </small>
            </label>
            {actionData?.error ? (
              <p className="banner banner-error" role="alert">
                {t(actionData.error)}
              </p>
            ) : null}
            <div className="actions end">
              <Link to={cv} className="button ghost">
                {t("cancel")}
              </Link>
              <button type="submit" className="primary" disabled={submitting}>
                {t(submitting ? "sending" : "sendInvitation")}
              </button>
            </div>
          </Form>
        ) : (
          <p className="banner banner-error" role="alert">
            {t("cannotInvite")}
          </p>
        )}
      </div>
    </Page>
  );
}
