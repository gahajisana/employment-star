import { env } from "cloudflare:workers";
import { Alert, Button, ConfigProvider, Popconfirm } from "antd";
import { Link, useFetcher } from "react-router";

import { createDb } from "@employment-star/db";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { parseVersionNumber } from "../resume/version-number";
import { requirePageUser } from "../resume/require-user.server";
import { getResume, getVersion } from "../resume/resume.server";
import { changeLabel } from "../resume/ui/change-label";
import { formatVersionDate } from "../resume/ui/format-date";
import { isConflict } from "../resume/ui/restore-fetcher";
import { ResumeDocument } from "../resume/ui/resume-document";
import type { action } from "./cv-editor.history";
import type { Route } from "./+types/cv-editor.history.$number";

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const number = parseVersionNumber(params.number);
  return [
    {
      title:
        number === null
          ? translate(lang, "versionHistory")
          : translate(lang, "versionNumber", { number }),
    },
  ];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const number = parseVersionNumber(params.number);
  if (number === null) throw new Response(null, { status: 404 });
  const db = createDb(env.DB);
  const [version, { version: current }] = await Promise.all([
    getVersion(db, user.id, number),
    getResume(db, user.id),
  ]);
  if (!version) throw new Response(null, { status: 404 });
  return { version, current, email: user.email };
}

export default function CvVersion({ loaderData }: Route.ComponentProps) {
  const { version, current, email } = loaderData;
  const t = useT();
  const lang = useLang();
  const fetcher = useFetcher<typeof action>();
  const conflict = isConflict(fetcher);

  return (
    <ConfigProvider
      theme={{
        token: { colorPrimary: "#E8392B", borderRadius: 12, controlHeight: 44 },
      }}
    >
      <main className="mx-auto flex max-w-[860px] flex-col gap-4 px-5 py-10 text-[#1F2937]">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={`/${lang}/cv-editor/history`}
            className="text-sm font-bold text-[#374151] no-underline"
          >
            {t("versionHistory")}
          </Link>
          {version.number !== current && (
            <Popconfirm
              title={t("restoreThisVersion")}
              okText={t("restore")}
              cancelText={t("cancel")}
              onConfirm={() =>
                fetcher.submit(
                  {
                    intent: "restore",
                    number: String(version.number),
                    baseVersion: String(current),
                  },
                  { method: "post", action: `/${lang}/cv-editor/history` },
                )
              }
            >
              <Button type="primary" disabled={conflict}>
                {t("restore")}
              </Button>
            </Popconfirm>
          )}
        </div>
        <h1 className="m-0 text-xl font-extrabold">
          {t("versionNumber", { number: version.number })}
        </h1>
        <p className="m-0 text-sm text-[#6B7280]">
          {changeLabel(version.change, t)} ·{" "}
          {formatVersionDate(version.createdAt, lang)}
        </p>
        {conflict && (
          <Alert
            type="warning"
            showIcon
            title={t("thisCvWasChangedInAnotherTabReloadToContinue")}
          />
        )}
        <ResumeDocument content={version.content} email={email} />
      </main>
    </ConfigProvider>
  );
}
