import { env } from "cloudflare:workers";
import { Link } from "react-router";

import { createDb } from "../db/index.server";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { completeness, isPartFilled } from "../resume/completeness";
import { requirePageUser } from "../resume/require-user.server";
import { getResume } from "../resume/resume.server";
import { SECTION_IDS } from "../resume/types";
import { CompletenessBar } from "../resume/ui/completeness-bar";
import { summarize } from "../resume/ui/section-summary";
import type { Route } from "./+types/cv-editor";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: translate(lang, "cvEditor") }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang);
  const { content, jobIntention } = await getResume(createDb(env.DB), user.id);
  return {
    content,
    filled: SECTION_IDS.map((id) => isPartFilled(content, jobIntention, id)),
    ...completeness(content, jobIntention),
  };
}

const pill =
  "rounded-full border border-solid border-[#DDE3EA] bg-white px-4 py-2 text-sm font-bold text-[#374151] no-underline hover:bg-[#F4F5F7]";

export default function CvEditor({ loaderData }: Route.ComponentProps) {
  const { content, filled, percent, missing } = loaderData;
  const t = useT();
  const lang = useLang();
  const base = `/${lang}/cv-editor`;

  return (
    <main className="mx-auto flex max-w-[860px] flex-col gap-6 px-5 py-10 text-[#1F2937]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-2xl font-extrabold tracking-tight">
          {t("cvEditor")}
        </h1>
        <div className="flex gap-2">
          <Link to={`${base}/history`} className={pill}>
            {t("versionHistory")}
          </Link>
          <Link to={`${base}/preview`} className={pill}>
            {t("preview")}
          </Link>
        </div>
      </div>
      <CompletenessBar percent={percent} missing={missing} />
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {SECTION_IDS.map((id, i) => {
          const summary = summarize(content, id, t);
          return (
            <li key={id}>
              <Link
                to={`${base}/${id}`}
                className="flex items-center justify-between gap-4 rounded-[14px] border border-solid border-[#DDE3EA] bg-white p-4 text-inherit no-underline hover:bg-[#F4F5F7]"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-bold">{t(id)}</span>
                  {summary && (
                    <span className="truncate text-sm text-[#6B7280]">
                      {summary}
                    </span>
                  )}
                </span>
                <span
                  className={`flex-none text-sm font-bold ${filled[i] ? "text-[#15803D]" : "text-[#6B7280]"}`}
                >
                  {t(filled[i] ? "filled" : "notFilled")}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
