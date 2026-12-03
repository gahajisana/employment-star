import { env } from "cloudflare:workers";
import { Button } from "antd";
import { Link } from "react-router";

import { createDb } from "../db/index.server";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import { getResume } from "../resume/resume.server";
import { ResumeDocument } from "../resume/ui/resume-document";
import type { Route } from "./+types/cv-editor.preview";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: translate(lang, "preview") }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang);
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
        <Button type="primary" onClick={() => window.print()}>
          {t("printOrSaveAsPdf")}
        </Button>
      </div>
      <ResumeDocument content={loaderData.content} email={loaderData.email} />
    </main>
  );
}
