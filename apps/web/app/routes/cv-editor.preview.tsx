import { env } from "cloudflare:workers";
import { Link } from "react-router";

import { createDb } from "@employment-star/db";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import { getResume } from "../resume/resume.server";
import { primaryLink } from "../resume/ui/editorial-classes";
import { ResumeDocument } from "../resume/ui/resume-document";
import type { Route } from "./+types/cv-editor.preview";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: translate(lang, "preview") }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const { content } = await getResume(createDb(env.DB), user.id);
  return { content, email: user.email };
}

export default function CvPreview({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const lang = useLang();
  return (
    <main className="mx-auto flex max-w-[860px] flex-col gap-4 px-5 py-10">
      <div data-print-hide className="flex items-center justify-between gap-3">
        <Link to={`/${lang}/cv-editor`}>{t("backToCv")}</Link>
        <button
          type="button"
          className={`${primaryLink} cursor-pointer border-0`}
          onClick={() => window.print()}
        >
          {t("printOrSaveAsPdf")}
        </button>
      </div>
      <ResumeDocument content={loaderData.content} email={loaderData.email} />
    </main>
  );
}
