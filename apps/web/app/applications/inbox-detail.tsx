import { Link } from "react-router";

import type { MessageRecord } from "@employment-star/db/schema";
import { localizedCatalogText, type MessageKey, useLang, useT } from "../i18n";
import { jobDetailLink } from "../jobs/links";
import type { ApplicationSummary } from "./applications.server";
import {
  APPLICATION_STATUS_LABEL,
  type ApplicationStatus,
  parseApplicationStatus,
} from "./types";

const statusStyle: Record<ApplicationStatus, string> = {
  delivered: "border-emerald-200 bg-emerald-50 text-emerald-800",
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  interview_invited: "border-blue-200 bg-blue-50 text-blue-700",
  not_suitable: "border-red-200 bg-red-50 text-red-700",
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const t = useT();
  return (
    <span
      className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyle[status]}`}
    >
      {t(APPLICATION_STATUS_LABEL[status])}
    </span>
  );
}

function payloadFields(
  message: MessageRecord,
): Record<string, string | number> {
  let payload = message.payload;
  if (typeof payload === "string") {
    // Older rows may contain a JSON string inside the JSON column.
    try {
      payload = JSON.parse(payload) as unknown;
    } catch {
      return {};
    }
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    return {};

  return Object.fromEntries(
    Object.entries(payload).filter(
      ([, value]) => typeof value === "string" || typeof value === "number",
    ),
  );
}

export function MessageText({
  message,
  jobTitle,
}: {
  message: MessageRecord;
  jobTitle?: string;
}) {
  const t = useT();
  const fields = payloadFields(message);
  const status = parseApplicationStatus(fields.status);
  if (status) fields.status = t(APPLICATION_STATUS_LABEL[status]);
  if (jobTitle) fields.job = jobTitle;
  return <>{t(message.body as MessageKey, fields)}</>;
}

function InterviewDetails({ message }: { message: MessageRecord }) {
  const t = useT();
  // TODO(F25): Show the interview state from the invitation payload.
  const { time, format, details, link } = payloadFields(message);
  const url = typeof link === "string" ? URL.parse(link) : null;
  const meetingUrl =
    url && ["https:", "http:"].includes(url.protocol) ? url.href : null;
  if (!time && !format && !details && !meetingUrl) return null;

  return (
    <dl className="m-0 grid gap-2 rounded-lg border border-gray-200 bg-white p-3.5 text-sm">
      {time && (
        <div className="flex flex-wrap justify-between gap-x-3">
          <dt className="text-gray-600">{t("interviewTime")}</dt>
          <dd className="m-0 font-semibold">{time}</dd>
        </div>
      )}
      {format && (
        <div className="flex flex-wrap justify-between gap-x-3">
          <dt className="text-gray-600">{t("interviewFormat")}</dt>
          <dd className="m-0 font-semibold">
            {format === "online" || format === "onSite" ? t(format) : format}
          </dd>
        </div>
      )}
      {details && (
        <div>
          <dt className="text-gray-600">{t("details")}</dt>
          <dd className="m-0 wrap-break-word whitespace-pre-line">{details}</dd>
        </div>
      )}
      {meetingUrl && (
        <div>
          <dt className="text-gray-600">{t("meetingLink")}</dt>
          <dd className="m-0 wrap-break-word">
            <a
              href={meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="text-brand hover:underline"
            >
              {meetingUrl}
            </a>
          </dd>
        </div>
      )}
    </dl>
  );
}

function ApplicationHistory({
  application,
  timeline,
  dateFormat,
}: {
  application: ApplicationSummary;
  timeline: MessageRecord[];
  dateFormat: Intl.DateTimeFormat;
}) {
  const t = useT();
  const events = timeline.map((event) => ({
    id: event.id,
    title: event.title as MessageKey,
    date: event.createdAt,
    status:
      event.type === "application_progress"
        ? parseApplicationStatus(payloadFields(event).status)
        : undefined,
  }));
  if (!events.some(({ status }) => status === "delivered")) {
    events.unshift({
      id: "submission",
      title: "applicationSent",
      date: application.createdAt,
      status: undefined,
    });
  }

  return (
    <div>
      <h3 className="m-0 mb-2 text-sm font-bold">{t("applicationHistory")}</h3>
      <ol className="m-0 list-none space-y-2 border-l-2 border-blue-200 p-0 pl-4">
        {events.map(({ id, title, date, status }) => (
          <li
            key={id}
            className="relative text-sm before:absolute before:top-1.5 before:-left-[21px] before:size-2 before:rounded-full before:bg-blue-600"
          >
            <p className="m-0 font-semibold">
              {t(status ? APPLICATION_STATUS_LABEL[status] : title)}
            </p>
            <time
              className="text-xs text-gray-600"
              dateTime={date.toISOString()}
            >
              {dateFormat.format(date)}
            </time>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function InboxDetail({
  application,
  message,
  timeline,
  dateFormat,
}: {
  application: ApplicationSummary | null;
  message: MessageRecord | null;
  timeline: MessageRecord[];
  dateFormat: Intl.DateTimeFormat;
}) {
  const lang = useLang();
  const t = useT();
  const job = application?.job;
  const jobTitle = job
    ? localizedCatalogText(lang, job.title, job.titleEn)
    : undefined;
  const invitation =
    message?.type === "interview"
      ? message
      : timeline.filter((entry) => entry.type === "interview").at(-1);
  const latestProgress = timeline
    .filter((entry) => entry.type === "application_progress")
    .at(-1);
  const notification =
    message ??
    (application?.status === "interview_invited"
      ? (invitation ?? latestProgress)
      : latestProgress);

  const reason = notification && payloadFields(notification).reason;

  return (
    <section
      aria-labelledby="message-detail-heading"
      className="grid gap-4 rounded-2xl border border-solid border-[#E5E7EB] bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-gray-200 pb-3">
        <h2
          id="message-detail-heading"
          className="m-0 text-xs font-bold tracking-wide text-gray-600 uppercase"
        >
          {t(application ? "applicationInterviewDetail" : "details")}
        </h2>
        {application && <StatusBadge status={application.status} />}
      </div>
      {job && (
        <div>
          <p className="m-0 text-base font-bold">{job.company}</p>
          <Link
            to={jobDetailLink(lang, job.id, "")}
            lang={jobTitle?.language}
            className="text-sm font-semibold text-brand hover:underline"
          >
            {jobTitle?.text ?? job.title}
            <span className="sr-only"> – {t("viewJob")}</span>
          </Link>
          <p className="m-0 text-xs text-gray-600">{job.city}</p>
        </div>
      )}
      {notification && (
        <div className="rounded-lg border border-gray-200 bg-white p-3.5 text-sm">
          {message && (
            <h3 className="m-0 mb-1.5 text-sm font-semibold">
              {t(message.title as MessageKey)}
            </h3>
          )}
          <p className="m-0 wrap-break-word whitespace-pre-line">
            <MessageText
              message={notification}
              jobTitle={jobTitle?.text ?? job?.title}
            />
          </p>
          {reason && (
            <p className="m-0 mt-1.5 wrap-break-word whitespace-pre-line">
              {reason}
            </p>
          )}
          {message && (
            <time
              className="mt-1.5 block text-xs text-gray-600"
              dateTime={message.createdAt.toISOString()}
            >
              {dateFormat.format(message.createdAt)}
            </time>
          )}
        </div>
      )}
      {invitation && <InterviewDetails message={invitation} />}
      {application && (
        <ApplicationHistory
          application={application}
          timeline={timeline}
          dateFormat={dateFormat}
        />
      )}
    </section>
  );
}
