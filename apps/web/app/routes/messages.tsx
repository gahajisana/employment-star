import { env } from "cloudflare:workers";
import { ConfigProvider, Select } from "antd";
import { useEffect, useRef } from "react";
import {
  data,
  Link,
  useFetcher,
  useLoaderData,
  useLocation,
  useRouteLoaderData,
  useSubmit,
} from "react-router";

import {
  getApplicationSummary,
  listApplications,
} from "../applications/applications.server";
import { parseInboxCursor } from "../applications/cursor";
import {
  InboxDetail,
  MessageText,
  StatusBadge,
} from "../applications/inbox-detail";
import { DEFAULT_INBOX_TAB, inboxLink } from "../applications/inbox-links";
import {
  getMessage,
  listApplicationMessages,
  listMessages,
  markAllRead,
  markApplicationProgressRead,
  markRead,
} from "../applications/messages.server";
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_LABEL,
  type ApplicationStatus,
  MESSAGE_TYPES,
  type MessageType,
  parseApplicationStatus,
} from "../applications/types";
import { createDb } from "@employment-star/db";
import { HOME_THEME } from "../home/theme";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  localizedCatalogText,
  type MessageKey,
  translate,
  useLang,
  useT,
} from "../i18n";
import { JobsLoadError } from "../jobs/load-error";
import { requirePageUser } from "../resume/require-user.server";
import type { Route } from "./+types/messages";
import type { loader as layoutLoader } from "./lang-layout";

export const headers: Route.HeadersFunction = ({ actionHeaders }) => {
  const headers = new Headers(actionHeaders);
  headers.set("Cache-Control", "private, no-store");
  return headers;
};

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "messages")} | Employment Star` }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  const user = await requirePageUser(request, params.lang, url);
  const query = url.searchParams;
  const tab =
    MESSAGE_TYPES.find((type) => type === query.get("tab")) ??
    DEFAULT_INBOX_TAB;
  const progress = tab === DEFAULT_INBOX_TAB;
  const status = parseApplicationStatus(query.get("status"));
  const cursor = query.get(progress ? "after" : "cursor") ?? undefined;
  const messageId = query.get("message");
  const applicationId =
    progress && !messageId ? query.get("application") : null;
  const explicit = Boolean(messageId || applicationId);

  const db = createDb(env.DB);
  const [applicationPage, messagePage, requestedMessage] = await Promise.all([
    progress ? listApplications(db, user.id, { status, cursor }) : null,
    progress ? null : listMessages(db, user.id, tab, { cursor }),
    messageId ? getMessage(db, user.id, messageId) : null,
  ]);
  const applications = applicationPage?.items ?? [];
  const messages = messagePage?.items ?? [];
  const candidate = messageId ? requestedMessage : messages[0];
  const message = candidate?.type === tab ? candidate : null;
  const selectedApplicationId = message?.applicationId ?? applicationId;
  const application = selectedApplicationId
    ? (applications.find(({ id }) => id === selectedApplicationId) ??
      (await getApplicationSummary(db, user.id, selectedApplicationId)))
    : explicit
      ? null
      : (applications[0] ?? null);
  const timeline = application
    ? await listApplicationMessages(db, user.id, application.id)
    : [];

  // Explicit opens submit a POST after navigation. The first-row preview and
  // speculative loads leave read state alone.
  const latestUnread = applicationId
    ? timeline
        .filter((event) => event.type === DEFAULT_INBOX_TAB && !event.readAt)
        .at(-1)
    : undefined;
  let opened: Record<string, string> | null = null;
  if (messageId && message && !message.readAt) {
    opened = { intent: "read-message", id: messageId };
  } else if (applicationId && latestUnread) {
    opened = {
      intent: "read-application",
      id: applicationId,
      through: `${latestUnread.createdAt.getTime()}_${latestUnread.id}`,
    };
  }

  const unavailable = explicit && !(messageId ? message : application);
  return data(
    {
      tab,
      status,
      cursor,
      applications,
      messages,
      nextCursor: applicationPage?.nextCursor ?? messagePage?.nextCursor,
      application,
      message,
      timeline,
      explicit,
      opened,
      unavailable,
      now: Date.now(),
    },
    { status: unavailable ? 404 : 200 },
  );
}

export async function action({ request, params, url }: Route.ActionArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  const user = await requirePageUser(request, params.lang, url);
  if (request.method !== "POST") {
    return data({ ok: false }, { status: 405, headers: { Allow: "POST" } });
  }

  const form = await request.formData().catch(() => null);
  const intent = form?.get("intent");
  const id = form?.get("id");
  const through = form?.get("through");
  const db = createDb(env.DB);
  try {
    if (intent === "read-all") {
      await markAllRead(db, user.id);
    } else if (intent === "read-message" && typeof id === "string" && id) {
      await markRead(db, user.id, id);
    } else if (intent === "read-application" && typeof id === "string" && id) {
      const cutoff =
        typeof through === "string" ? parseInboxCursor(through) : null;
      if (!cutoff) return data({ ok: false }, { status: 400 });
      await markApplicationProgressRead(db, user.id, id, cutoff);
    } else {
      return data({ ok: false }, { status: 400 });
    }
    return { ok: true };
  } catch (error) {
    console.error("Could not mark messages as read", error);
    return data({ ok: false }, { status: 500 });
  }
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadMessages" />;
}

const TAB_LABEL: Record<MessageType, MessageKey> = {
  application_progress: "applicationProgress",
  interview: "interviews",
  system: "system",
};

const rowAnchor = (id: string) => `inbox-item-${id}`;
const control =
  "rounded-[10px] border border-solid border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-ink no-underline hover:border-brand focus-visible:outline-2 focus-visible:outline-brand";

function relativeTime(
  date: Date,
  now: number,
  format: Intl.RelativeTimeFormat,
) {
  const minutes = Math.trunc((date.getTime() - now) / 60_000);
  if (Math.abs(minutes) >= 1440)
    return format.format(Math.trunc(minutes / 1440), "day");
  if (Math.abs(minutes) >= 60)
    return format.format(Math.trunc(minutes / 60), "hour");
  return minutes === 0
    ? format.format(0, "second")
    : format.format(minutes, "minute");
}

export default function Messages() {
  const {
    tab,
    status,
    cursor,
    applications,
    messages,
    nextCursor,
    application,
    message,
    timeline,
    explicit,
    opened,
    unavailable,
    now,
  } = useLoaderData<typeof loader>();
  const session = useRouteLoaderData<typeof layoutLoader>("routes/lang-layout");
  const lang = useLang();
  const t = useT();
  const submitFilter = useSubmit();
  const { pathname, search } = useLocation();
  const formAction = pathname + search;
  const markAll = useFetcher<typeof action>();
  const { submit: markOpened, data: openedResult } =
    useFetcher<typeof action>();
  const submitted = useRef<string | null>(null);
  const backLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!opened) {
      submitted.current = null;
      return;
    }
    const key = JSON.stringify(opened);
    if (submitted.current === key) return;
    submitted.current = key;
    void markOpened(opened, { method: "post", action: formAction });
  }, [opened, markOpened, formAction]);
  useEffect(() => {
    backLink.current?.focus({ preventScroll: true });
  }, [formAction]);

  const progress = tab === DEFAULT_INBOX_TAB;
  const listState = { tab, status, cursor };
  const selectedId = progress ? application?.id : message?.id;
  // An empty list has no preview: let it take the full width instead of 3/5.
  const twoColumns = Boolean(application || message || explicit);
  const dateFormat = new Intl.DateTimeFormat(LOCALES[lang], {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
  const relativeFormat = new Intl.RelativeTimeFormat(LOCALES[lang], {
    numeric: "auto",
  });
  const items = progress
    ? applications.map((item) => ({
        id: item.id,
        href: inboxLink(lang, { ...listState, application: item.id }),
        title: item.job.company,
        subtitle: `${localizedCatalogText(lang, item.job.title, item.job.titleEn).text ?? item.job.title} · ${item.job.city}`,
        date: item.updatedAt,
        unread: item.unread,
        status: item.status,
      }))
    : messages.map((item) => ({
        id: item.id,
        href: inboxLink(lang, { ...listState, message: item.id }),
        title: item.company ?? t(item.title as MessageKey),
        subtitle: localizedCatalogText(lang, item.jobTitle, item.jobTitleEn)
          .text ?? <MessageText message={item} />,
        date: item.createdAt,
        unread: !item.readAt,
        status: null,
      }));
  // Return to the selected row on mobile. When a deep link is outside this
  // page of results, the same link takes the user to the top of the list.
  const rowHash =
    selectedId && items.some(({ id }) => id === selectedId)
      ? `#${encodeURIComponent(rowAnchor(selectedId))}`
      : "";
  const backToList = `${inboxLink(lang, listState)}${rowHash}`;
  const readError =
    markAll.data?.ok === false || (opened && openedResult?.ok === false);

  return (
    <main className="plain-headings page-wrap px-gutter pt-8 pb-16 sm:pb-20">
      <div>
        <h1 className="m-0 mb-5 text-[clamp(22px,2.4vw,28px)] font-semibold tracking-[-0.02em] capitalize">
          {t("messages")}
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap gap-2" aria-label={t("messages")}>
            {MESSAGE_TYPES.map((type) => {
              const count = session?.unread?.[type] ?? 0;
              const active = type === tab;
              return (
                <Link
                  key={type}
                  to={inboxLink(lang, { tab: type, status })}
                  aria-current={active ? "page" : undefined}
                  aria-label={
                    count > 0
                      ? `${t(TAB_LABEL[type])}, ${count} ${t("unread")}`
                      : undefined
                  }
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-solid px-3.5 text-sm font-medium no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${active ? "border-brand bg-brand text-white" : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#A8B8DF] hover:text-brand"}`}
                >
                  {t(TAB_LABEL[type])}
                  {count > 0 && (
                    <span
                      aria-hidden="true"
                      className="min-w-5 rounded-full bg-accent-ink px-1.5 text-center text-xs leading-5 font-bold text-white"
                    >
                      {count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <markAll.Form method="post" action={formAction}>
            <button
              type="submit"
              name="intent"
              value="read-all"
              className={`${control} cursor-pointer disabled:cursor-default disabled:text-gray-500 disabled:hover:border-gray-200`}
              disabled={!session?.unreadTotal || markAll.state !== "idle"}
            >
              {t("markAllAsRead")}
            </button>
          </markAll.Form>
        </div>
        {readError && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {t("couldNotMarkMessagesAsRead")}
          </p>
        )}

        <div
          className={`mt-5 grid gap-6 ${twoColumns ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}
        >
          <div
            className={`${explicit ? "hidden lg:block" : ""} min-w-0 self-start overflow-hidden rounded-2xl border border-solid border-[#E5E7EB] bg-white`}
          >
            {progress && (
              <div className="flex flex-wrap items-center gap-2 border-0 border-b border-solid border-[#F1F3F5] bg-[#F8FAFC] px-4 py-2.5">
                <label
                  htmlFor="application-status"
                  className="text-xs font-semibold text-gray-600"
                >
                  {t("status")}
                </label>
                {/* Same pill Select as the jobs filters, not the browser's own list. */}
                <ConfigProvider theme={HOME_THEME}>
                  <Select<ApplicationStatus | "">
                    id="application-status"
                    className="min-w-44 [&_.ant-select-selector]:!rounded-full [&.ant-select]:!rounded-full"
                    popupMatchSelectWidth={false}
                    value={status ?? ""}
                    options={[
                      { value: "", label: t("all") },
                      ...APPLICATION_STATUSES.map((option) => ({
                        value: option,
                        label: t(APPLICATION_STATUS_LABEL[option]),
                      })),
                    ]}
                    onChange={(value) => {
                      void submitFilter(value ? { status: value } : {}, {
                        method: "get",
                        action: inboxLink(lang),
                      });
                    }}
                  />
                </ConfigProvider>
              </div>
            )}

            {items.length ? (
              <ul
                aria-label={t(TAB_LABEL[tab])}
                className="m-0 list-none divide-y divide-[#F1F3F5] p-0"
              >
                {items.map((item) => (
                  <li
                    key={item.id}
                    id={rowAnchor(item.id)}
                    className="scroll-mt-32"
                  >
                    <Link
                      to={item.href}
                      aria-current={item.id === selectedId ? "true" : undefined}
                      className={`relative grid items-center gap-2 py-4 pr-4 pl-9 text-ink no-underline outline-offset-[-2px] hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-brand sm:grid-cols-[minmax(0,1fr)_auto] ${item.id === selectedId ? "bg-blue-50/70" : ""}`}
                    >
                      {item.unread && (
                        <>
                          <span
                            className="absolute top-5 left-4 size-2 rounded-full bg-accent"
                            aria-hidden="true"
                          />
                          <span className="sr-only">{t("unread")}</span>
                        </>
                      )}
                      <span className="min-w-0 wrap-break-word">
                        <span className="block text-sm font-bold">
                          {item.title}
                        </span>
                        <span className="block text-xs text-gray-600">
                          {item.subtitle}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                        {item.status && <StatusBadge status={item.status} />}
                        <time
                          dateTime={item.date.toISOString()}
                          title={dateFormat.format(item.date)}
                          className="text-xs text-gray-600 sm:w-[5.5rem] sm:text-right"
                        >
                          {relativeTime(item.date, now, relativeFormat)}
                        </time>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-gray-600">
                <p className="m-0">
                  {t(
                    cursor || (progress && status)
                      ? "noResultsFound"
                      : progress
                        ? "youHaveNotAppliedToAnyJobsYet"
                        : "noMessagesYet",
                  )}
                </p>
                {progress && !status && !cursor && (
                  <Link to={`/${lang}/jobs`} className={control}>
                    {t("browseJobs")}
                  </Link>
                )}
              </div>
            )}

            {(cursor || nextCursor) && (
              <div className="flex flex-wrap gap-2 border-0 border-t border-solid border-gray-200 px-4 py-3">
                {cursor && (
                  <Link
                    to={inboxLink(lang, { tab, status })}
                    className={control}
                  >
                    {t("backToFirstPage")}
                  </Link>
                )}
                {nextCursor && (
                  <Link
                    to={inboxLink(lang, { tab, status, cursor: nextCursor })}
                    className={control}
                  >
                    {t("next")}
                  </Link>
                )}
              </div>
            )}
          </div>

          {twoColumns && (
            <div className={explicit ? "min-w-0" : "hidden min-w-0 lg:block"}>
              {explicit && (
                <Link
                  to={backToList}
                  ref={backLink}
                  className={`mb-3 inline-flex text-sm font-semibold text-brand hover:underline ${unavailable ? "" : "lg:hidden"}`}
                >
                  ← {t("backToMessages")}
                </Link>
              )}
              {(application || message) && (
                <InboxDetail
                  application={application}
                  message={message}
                  timeline={timeline}
                  dateFormat={dateFormat}
                />
              )}
              {unavailable && (
                <p className="m-0 rounded-2xl border border-solid border-[#E5E7EB] bg-white p-5 text-sm text-gray-700">
                  {t("theRequestedPageCouldNotBeFound")}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
