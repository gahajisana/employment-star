import { env } from "cloudflare:workers";
import { data, Link, useLoaderData } from "react-router";

import { getMessage, markRead } from "../applications/messages.server";
import type { InterviewPayload } from "../applications/types";
import { createDb } from "../db/index.server";
import {
  DEFAULT_LANG,
  isLang,
  translate,
  useLang,
  useT,
  type MessageKey,
} from "../i18n";
import { jobDetailLink } from "../jobs/links";
import { JobsLoadError } from "../jobs/load-error";
import { requirePageUser } from "../resume/require-user.server";
import { MessageText } from "./messages";
import type { Route } from "./+types/message-detail";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "messages")} | Employment Star` }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const db = createDb(env.DB);
  const message = await getMessage(db, user.id, params.messageId);
  if (!message) throw data(null, { status: 404 });
  // Opening a message marks it read (unread badges).
  await markRead(db, user.id, message.id);
  return { message: { ...message, readAt: message.readAt ?? new Date() } };
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotLoadMessages" />;
}

export default function MessageDetail() {
  const { message } = useLoaderData<typeof loader>();
  const t = useT();
  const lang = useLang();

  const payload = (() => {
    // json-mode column: already an object; very old rows may be strings.
    const raw = message.payload;
    if (raw == null) return {} as InterviewPayload;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as InterviewPayload;
      } catch {
        return {} as InterviewPayload;
      }
    }
    return raw as InterviewPayload;
  })();

  return (
    <main className="page-wrap px-gutter pt-7 sm:pt-9">
      <div className="mb-4">
        <Link
          to={`/${lang}/messages`}
          className="text-sm text-[#64748B] no-underline hover:underline"
        >
          ← {t("backToMessages")}
        </Link>
      </div>
      <section className="rounded-2xl border border-solid border-[#E5E7EB] bg-white p-[22px]">
        <h1 className="m-0 mb-2 text-xl font-bold">
          {t(message.title as MessageKey)}
        </h1>
        <p className="m-0 text-sm text-[#334155]">
          <MessageText message={message} bodyT={t} />
        </p>

        {message.type === "interview" && (
          <dl className="mt-4 grid gap-2 text-sm">
            {payload.time && (
              <div className="flex gap-2">
                <dt className="font-semibold">{t("interviewTime")}:</dt>
                <dd className="m-0">{payload.time}</dd>
              </div>
            )}
            {payload.format && (
              <div className="flex gap-2">
                <dt className="font-semibold">{t("interviewFormat")}:</dt>
                <dd className="m-0">{payload.format}</dd>
              </div>
            )}
          </dl>
        )}

        {message.jobId && (
          <p className="mt-4 mb-0">
            <Link
              to={jobDetailLink(lang, message.jobId, "")}
              className="text-sm font-semibold text-[#1E3A8A] no-underline hover:underline"
            >
              {t("viewJob")} →
            </Link>
          </p>
        )}
      </section>
    </main>
  );
}
