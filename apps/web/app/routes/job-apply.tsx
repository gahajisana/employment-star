import { env } from "cloudflare:workers";
import { CheckCircleFilled } from "@ant-design/icons";
import { useState } from "react";
import {
  data,
  Form,
  Link,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router";

import {
  applyForJob,
  getApplicationState,
} from "../applications/applications.server";
import { inboxLink } from "../applications/inbox-links";
import { MESSAGE_TO_EMPLOYER_MAX } from "../applications/types";
import { createDb } from "@employment-star/db";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  localizedCatalogText,
  translate,
  useLang,
  useT,
} from "../i18n";
import { getJobDetail } from "../jobs/catalog.server";
import { getDemoJobDetail } from "../jobs/demo.server";
import { jobDetailLink } from "../jobs/links";
import { JobsLoadError } from "../jobs/load-error";
import { requirePageUser } from "../resume/require-user.server";
import { CompletenessBar } from "../resume/ui/completeness-bar";
import type { Route } from "./+types/job-apply";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [
    { title: `${translate(lang, "checkBeforeApplying")} | Employment Star` },
  ];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const jobId = params.jobId;

  const demo = getDemoJobDetail(jobId);
  const db = createDb(env.DB);
  const [detail, state] = demo
    ? [demo.detail, null]
    : await Promise.all([
        getJobDetail(db, jobId),
        getApplicationState(db, user.id, jobId),
      ]);
  if (!detail) throw data(null, { status: 404 });

  return {
    lang,
    demo: Boolean(demo),
    job: {
      id: detail.job.id,
      title: detail.job.title,
      titleEn: detail.job.titleEn,
      status: detail.job.status,
    },
    state,
  };
}

type ApplyActionData =
  | { ok: true; applicationId: string; created: boolean }
  | { ok: false; message: "couldNotSendYourApplicationPleaseTryAgain" };

export async function action({ request, params, url }: Route.ActionArgs) {
  const fail = (status = 400) =>
    data<ApplyActionData>(
      { ok: false, message: "couldNotSendYourApplicationPleaseTryAgain" },
      { status },
    );
  if (request.method !== "POST") return fail(405);

  const user = await requirePageUser(request, params.lang, url);
  const jobId = params.jobId;
  if (!jobId || jobId.length > 100 || getDemoJobDetail(jobId)) return fail(404);

  const form = await request.formData().catch(() => null);
  if (form?.get("intent") !== "apply") return fail();
  const note = form.get("messageToEmployer");

  const db = createDb(env.DB);
  const result = await applyForJob(
    db,
    user.id,
    jobId,
    typeof note === "string" ? note : undefined,
  );
  // The pre-check screen already explains blocks; a failed submit is
  // either a race (job closed, CV changed) or a server error.
  if (!result.ok) return fail(result.code === "message_too_long" ? 400 : 409);
  return data<ApplyActionData>({
    ok: true,
    applicationId: result.application.id,
    created: result.created,
  });
}

export function ErrorBoundary() {
  return <JobsLoadError message="couldNotSendYourApplicationPleaseTryAgain" />;
}

const panel =
  "rounded-2xl border border-solid border-[#E5E7EB] bg-white p-[22px]";

export default function JobApply() {
  const { lang, demo, job, state } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const t = useT();
  const locale = LOCALES[useLang()];
  const sending = useNavigation().formMethod === "POST";
  const [note, setNote] = useState("");
  const fmt = (d: string | Date) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
      new Date(d),
    );

  if (actionData?.ok) {
    return (
      <main className="page-wrap px-gutter pt-7 sm:pt-9">
        <section className={`${panel} flex flex-col items-start gap-4`}>
          <CheckCircleFilled className="text-3xl text-[#15803D]" />
          <h1 className="m-0 text-xl font-bold">
            {t("applicationSentWeWillUpdateYouInMessages")}
          </h1>
          <div className="flex gap-4 text-sm font-semibold">
            <Link
              to={inboxLink(lang, { application: actionData.applicationId })}
              className="text-[#1E3A8A] no-underline hover:underline"
            >
              {t("viewMyApplications")} →
            </Link>
            <Link
              to={jobDetailLink(lang, job.id, "")}
              className="text-[#64748B] no-underline hover:underline"
            >
              {t("viewJob")}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const blockedReason = demo
    ? null
    : !state?.jobOpen
      ? t("thisJobIsNoLongerAcceptingApplications")
      : state.existing
        ? t("youAlreadyAppliedOnDate", {
            date: fmt(state.existing.createdAt),
          })
        : null;
  const submittable =
    !demo && state?.jobOpen && !state.existing && state.canApply;
  const title = localizedCatalogText(lang, job.title, job.titleEn);

  return (
    <main className="page-wrap px-gutter pt-7 sm:pt-9">
      <div className="mb-4">
        <Link
          to={jobDetailLink(lang, job.id, "")}
          className="text-sm text-[#64748B] no-underline hover:underline"
        >
          ← <span lang={title.language}>{title.text ?? job.title}</span>
        </Link>
      </div>
      <h1 className="m-0 mb-1 text-2xl font-bold">
        {t("checkBeforeApplying")}
      </h1>
      <p className="m-0 mb-5 text-sm text-[#64748B]">
        {t("weCheckedYourResumeAndThisJob")}
      </p>

      {blockedReason && (
        <p
          role="alert"
          className="mb-5 rounded-[10px] border border-solid border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-sm font-semibold text-[#92400E]"
        >
          {blockedReason}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <section className={panel}>
          <h2 className="m-0 mb-3 text-base font-bold">
            {t("submitApplication")}
          </h2>
          <Form method="post" className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t("messageToTheEmployerOptional")}
              <textarea
                name="messageToEmployer"
                maxLength={MESSAGE_TO_EMPLOYER_MAX}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={5}
                className="rounded-[10px] border border-solid border-[#E5E7EB] p-3 text-sm font-normal"
              />
              <span className="text-xs font-normal text-[#64748B]">
                {note.length}/{MESSAGE_TO_EMPLOYER_MAX}
              </span>
            </label>
            {actionData && !actionData.ok && (
              <p
                role="alert"
                className="m-0 text-sm font-semibold text-[#B91C1C]"
              >
                {t(actionData.message)}
              </p>
            )}
            <button
              type="submit"
              name="intent"
              value="apply"
              disabled={!submittable || sending}
              className={`h-11 rounded-[10px] border-0 px-6 text-sm font-medium ${
                submittable
                  ? "cursor-pointer bg-brand text-white hover:opacity-90"
                  : "cursor-not-allowed bg-brand-soft text-brand"
              }`}
            >
              {t("submitApplication")}
            </button>
          </Form>
        </section>

        {state && (
          <CompletenessBar percent={state.percent} missing={state.missing} />
        )}
      </div>
    </main>
  );
}
