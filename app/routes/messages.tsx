import { env } from "cloudflare:workers";
import { Link, useLoaderData } from "react-router";

import { listMessages, unreadCounts } from "../applications/messages.server";
import { MESSAGE_TYPES, type MessageType } from "../applications/types";
import type { MessageRecord } from "../db/schema";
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
import { JobsLoadError } from "../jobs/load-error";
import { requirePageUser } from "../resume/require-user.server";
import type { Route } from "./+types/messages";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "messages")} | Employment Star` }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const tabParam = url.searchParams.get("tab");
  const tab: MessageType = (MESSAGE_TYPES as readonly string[]).includes(
    tabParam ?? "",
  )
    ? (tabParam as MessageType)
    : "application_progress";

  const db = createDb(env.DB);
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const [page, unread] = await Promise.all([
    listMessages(db, user.id, tab, { cursor }),
    unreadCounts(db, user.id),
  ]);
  return { tab, unread, ...page };
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadMessages" />;
}

const TAB_KEY: Record<MessageType, MessageKey> = {
  application_progress: "applicationProgress",
  interview: "interviewInvitations",
  system: "systemMessages",
};

/** Renders a stored glossary key + JSON payload in the active language. */
export function MessageText({
  message,
  bodyT,
}: {
  message: MessageRecord;
  bodyT: (key: MessageKey, vars?: Record<string, string | number>) => string;
}) {
  const payload = (() => {
    // json-mode column: already an object; very old rows may be strings.
    const raw = message.payload;
    if (raw == null) return {} as Record<string, string>;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as Record<string, string>;
      } catch {
        return {} as Record<string, string>;
      }
    }
    return raw as Record<string, string>;
  })();
  const vars: Record<string, string> = { ...payload };
  if (payload.status) {
    const key = (
      {
        delivered: "delivered",
        pending: "pending",
        interview_invited: "interviewInvited",
        not_suitable: "notSuitable",
      } as const
    )[payload.status];
    if (key) vars.status = bodyT(key);
  }
  const key = message.body as MessageKey;
  return <>{bodyT(key, vars)}</>;
}

export default function Messages() {
  const { tab, unread, items, nextCursor } = useLoaderData<typeof loader>();
  const t = useT();
  const lang = useLang();
  const fmt = (d: string | Date) =>
    new Intl.DateTimeFormat(LOCALES[lang], {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(d));

  return (
    <main className="page-wrap px-gutter pt-7 sm:pt-9">
      <h1 className="m-0 mb-5 text-2xl font-bold">{t("messages")}</h1>

      <nav className="mb-5 flex flex-wrap gap-2" aria-label={t("messages")}>
        {MESSAGE_TYPES.map((type) => {
          const active = type === tab;
          const count = unread[type];
          return (
            <Link
              key={type}
              to={`?tab=${type}`}
              aria-current={active ? "true" : undefined}
              className={`relative rounded-full border border-solid px-3.5 py-1.5 text-sm no-underline ${
                active
                  ? "border-brand bg-brand text-white"
                  : "border-[#E5E7EB] bg-white text-ink hover:border-brand"
              }`}
            >
              {t(TAB_KEY[type])}
              {count > 0 && (
                <span
                  aria-label={`${count} ${t("unread")}`}
                  className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[11px] font-bold text-white"
                >
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {items.length === 0 ? (
        <section className="rounded-2xl border border-solid border-[#E5E7EB] bg-white p-[22px] text-center">
          <p className="m-0 text-sm text-[#64748B]">{t("noMessagesYet")}</p>
        </section>
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {items.map((m) => (
              <li key={m.id}>
                <Link
                  to={`/${lang}/messages/${m.id}`}
                  className="flex items-start gap-3 rounded-2xl border border-solid border-[#E5E7EB] bg-white p-4 text-ink no-underline hover:border-brand"
                >
                  {!m.readAt && (
                    <span
                      aria-label={t("unread")}
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#DC2626]"
                    />
                  )}
                  <div className={m.readAt ? "sm:pl-5" : ""}>
                    <p className="m-0 text-sm font-semibold">
                      {t(m.title as MessageKey)}
                    </p>
                    <p className="m-0 mt-0.5 text-sm text-[#64748B]">
                      <MessageText message={m} bodyT={t} />
                    </p>
                    <p className="m-0 mt-1 text-xs text-[#94A3B8]">
                      {fmt(m.createdAt)}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {nextCursor && (
            <Link
              to={`?tab=${tab}&cursor=${encodeURIComponent(nextCursor)}`}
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
